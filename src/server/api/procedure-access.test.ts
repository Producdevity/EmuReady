import { TRPCError } from '@trpc/server'
import axios from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { PROCEDURE_ACCESS, type Requirement } from '@/test/procedure-access'
import {
  callProcedure,
  type Procedure,
  PROCEDURES,
  SAMPLE_ID,
  sampleOf,
  toInputJsonSchema,
} from '@/test/procedures'
import { PERMISSIONS, type PermissionKey, ROLE_HIERARCHY } from '@/utils/permission-system'
import { Role } from '@orm'

vi.mock('@clerk/nextjs/server', () => ({ auth: async () => ({ userId: null }) }))
vi.mock('@/server/db', () => {
  const rejectOffline = (_: unknown, reject: (error: Error) => void) =>
    reject(new Error('This test has no database'))
  const unreachable: unknown = new Proxy(() => {}, {
    get: (_, key) => (key === 'then' ? rejectOffline : unreachable),
    apply: () => unreachable,
  })
  return { prisma: unreachable }
})

interface Caller {
  role: Role
  permissions: PermissionKey[]
}

const VISITOR = null
const OTHER_ID = '00000000-0000-4000-8000-000000000001'
const REFUSALS = new Set(['UNAUTHORIZED', 'FORBIDDEN'])
const ALL_PERMISSIONS = Object.values(PERMISSIONS)

function isRole(requirement: Requirement): requirement is Role {
  return requirement in Role
}

function isPermission(requirement: Requirement): requirement is PermissionKey {
  return requirement !== 'signedIn' && !isRole(requirement)
}

function requirementsOf(path: string): Requirement[] {
  const access = PROCEDURE_ACCESS[path] ?? []
  return access === 'public' ? [] : [access].flat()
}

function lowestCaller(requirements: Requirement[]): Caller | null {
  if (requirements.length === 0) return VISITOR
  return {
    role: requirements.find(isRole) ?? Role.USER,
    permissions: requirements.filter(isPermission),
  }
}

/** For each requirement, someone who has every other right. */
function callersWithout(requirements: Requirement[]): (Caller | null)[] {
  const callers = requirements.flatMap((requirement): Caller[] => {
    if (requirement === 'signedIn') return []
    if (isRole(requirement)) {
      const roleBelow = ROLE_HIERARCHY[ROLE_HIERARCHY.indexOf(requirement) - 1]
      return [{ role: roleBelow, permissions: ALL_PERMISSIONS }]
    }
    const permissions = ALL_PERMISSIONS.filter((permission) => permission !== requirement)
    return [{ role: Role.SUPER_ADMIN, permissions }]
  })
  return requirements.length > 0 ? [VISITOR, ...callers] : []
}

async function isRefusedAs(userId: string, procedure: Procedure, caller: Caller | null) {
  const user = caller && { id: userId, email: null, name: null, showNsfw: false, ...caller }
  const [schema] = procedure.inputs
  const context = { prisma, headers: new Headers(), session: user && { user } }
  try {
    await callProcedure(procedure, context, schema && sampleOf(toInputJsonSchema(schema)))
    return false
  } catch (error) {
    return error instanceof TRPCError && REFUSALS.has(error.code)
  }
}

/** Some procedures only work on oneself and others only on someone else. */
async function isRefused(procedure: Procedure, caller: Caller | null) {
  return (
    (await isRefusedAs(SAMPLE_ID, procedure, caller)) &&
    (await isRefusedAs(OTHER_ID, procedure, caller))
  )
}

describe('procedure access', () => {
  beforeEach(() => {
    const rejectOffline = () => Promise.reject(new Error('This test has no network'))
    vi.stubGlobal('fetch', rejectOffline)
    axios.defaults.adapter = rejectOffline
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('is decided for every procedure', () => {
    const paths = PROCEDURES.map((procedure) => procedure.path)
    const undecided = paths.filter((path) => !(path in PROCEDURE_ACCESS))
    const removed = Object.keys(PROCEDURE_ACCESS).filter((path) => !paths.includes(path))

    expect(
      undecided,
      'Add these to src/test/procedure-access.ts with the lowest role or permission that may call them',
    ).toEqual([])
    expect(removed, 'Remove these from src/test/procedure-access.ts').toEqual([])
  })

  it('is refused to everyone who lacks a required right', async () => {
    const wronglyAllowed: string[] = []
    for (const procedure of PROCEDURES) {
      const requirements = requirementsOf(procedure.path)
      for (const caller of callersWithout(requirements)) {
        if (await isRefused(procedure, caller)) continue
        wronglyAllowed.push(
          `${procedure.path} (${requirements.join(', ')}): ${caller?.role ?? 'visitor'}`,
        )
      }
    }
    expect(wronglyAllowed).toEqual([])
  })

  it('is given to the lowest caller with the required rights', async () => {
    const wronglyRefused: string[] = []
    for (const procedure of PROCEDURES) {
      const caller = lowestCaller(requirementsOf(procedure.path))
      if (await isRefused(procedure, caller)) wronglyRefused.push(procedure.path)
    }
    expect(wronglyRefused).toEqual([])
  })
})
