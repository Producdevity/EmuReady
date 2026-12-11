import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, Prisma, Role } from '@orm'

vi.unmock('@/server/api/trpc')
const database = vi.hoisted(() => ({
  emulator: {
    findMany: vi.fn(),
    count: vi.fn(),
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    update: vi.fn(),
  },
  verifiedDeveloper: { findUnique: vi.fn() },
}))
vi.mock('@/server/db', () => ({ prisma: database }))

const { emulatorsRouter } = await import('./emulators')

function caller(role: Role, permissions: string[]) {
  return emulatorsRouter.createCaller({
    prisma,
    headers: new Headers(),
    session: {
      user: {
        id: 'authenticated-user',
        name: 'User',
        email: 'user@example.test',
        role,
        permissions,
        showNsfw: false,
      },
    },
  })
}

describe('emulator admin catalog permissions', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    database.emulator.findMany.mockResolvedValue([])
    database.emulator.count.mockResolvedValue(0)
  })

  it.each([Role.USER, Role.DEVELOPER, Role.ADMIN])(
    'rejects %s without admin-panel permission before querying the catalog',
    async (role) => {
      await expect(caller(role, []).getForAdmin({})).rejects.toMatchObject({ code: 'FORBIDDEN' })
      expect(database.emulator.findMany).not.toHaveBeenCalled()
      expect(database.emulator.count).not.toHaveBeenCalled()
    },
  )

  it('restricts developers to their assigned emulators, including filtered totals', async () => {
    await caller(Role.DEVELOPER, [PERMISSIONS.ACCESS_ADMIN_PANEL]).getForAdmin({ search: 'Eden' })
    expect(database.emulator.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          verifiedDevelopers: { some: { userId: 'authenticated-user' } },
        }),
      }),
    )
    expect(database.emulator.count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        verifiedDevelopers: { some: { userId: 'authenticated-user' } },
      }),
    })
  })

  it('allows admin catalog access without applying a developer ownership filter', async () => {
    await caller(Role.ADMIN, [PERMISSIONS.ACCESS_ADMIN_PANEL]).getForAdmin({})
    expect(database.emulator.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: {} }))
  })

  it.each(['', '   '])('ignores a blank admin search %j', async (search) => {
    await caller(Role.ADMIN, [PERMISSIONS.ACCESS_ADMIN_PANEL]).getForAdmin({ search })

    expect(database.emulator.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: {} }))
    expect(database.emulator.count).toHaveBeenCalledWith({ where: {} })
  })

  it('matches all search words against emulator names in both rows and totals', async () => {
    await caller(Role.ADMIN, [PERMISSIONS.ACCESS_ADMIN_PANEL]).getForAdmin({
      search: '  Eden NX  ',
    })
    const where = {
      OR: [
        {
          AND: [
            { name: { contains: 'Eden', mode: Prisma.QueryMode.insensitive } },
            { name: { contains: 'NX', mode: Prisma.QueryMode.insensitive } },
          ],
        },
      ],
    }

    expect(database.emulator.findMany).toHaveBeenCalledWith(expect.objectContaining({ where }))
    expect(database.emulator.count).toHaveBeenCalledWith({ where })
  })

  it('retains phrase searches across names and descriptions in the public catalog', async () => {
    await caller(Role.USER, []).get({ search: 'Eden NX' })
    const where = {
      OR: [
        { name: { contains: 'Eden NX', mode: Prisma.QueryMode.insensitive } },
        { description: { contains: 'Eden NX', mode: Prisma.QueryMode.insensitive } },
      ],
    }

    expect(database.emulator.findMany).toHaveBeenCalledWith(expect.objectContaining({ where }))
    expect(database.emulator.count).toHaveBeenCalledWith({ where })
  })
})

describe('public emulator list', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    database.emulator.findMany.mockResolvedValue([])
    database.emulator.count.mockResolvedValue(0)
  })

  it('offers only emulators with an approved PC report when asked to', async () => {
    await caller(Role.USER, []).get({ hasPcReports: true })

    const where = { pcListings: { some: { status: ApprovalStatus.APPROVED } } }
    expect(database.emulator.findMany).toHaveBeenCalledWith(expect.objectContaining({ where }))
    expect(database.emulator.count).toHaveBeenCalledWith({ where })
  })
})

describe('emulator updates', () => {
  const id = '00000000-0000-4000-a000-000000000001'
  const permissions = [PERMISSIONS.MANAGE_EMULATORS]

  beforeEach(() => {
    vi.resetAllMocks()
    database.emulator.findUnique.mockResolvedValue({ id, name: 'Edn' })
    database.emulator.findFirst.mockResolvedValue(null)
  })

  it('keeps the logo, description and links when only the name is sent', async () => {
    await caller(Role.ADMIN, permissions).update({ id, name: 'Eden' })

    expect(database.emulator.update).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ where: { id }, data: { name: 'Eden' } }),
    )
  })

  it('empties fields that are sent as null', async () => {
    await caller(Role.ADMIN, permissions).update({ id, name: 'Eden', logo: null })

    expect(database.emulator.update).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ data: { name: 'Eden', logo: null } }),
    )
  })

  it('refuses a name that another emulator has', async () => {
    database.emulator.findFirst.mockResolvedValue({ id: 'other', name: 'Eden' })

    await expect(
      caller(Role.ADMIN, permissions).update({ id, name: 'Eden' }),
    ).rejects.toMatchObject({ code: 'CONFLICT' })
    expect(database.emulator.update).not.toHaveBeenCalled()
  })

  it('refuses developers who are not verified for the emulator', async () => {
    database.verifiedDeveloper.findUnique.mockResolvedValue(null)

    await expect(
      caller(Role.DEVELOPER, permissions).update({ id, name: 'Eden' }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })
    expect(database.emulator.update).not.toHaveBeenCalled()
  })
})
