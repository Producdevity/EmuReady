import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createPrismaClient } from '@/server/prisma-client'
import { EmulatorsRepository } from '@/server/repositories/emulators.repository'
import { SystemsRepository } from '@/server/repositories/systems.repository'
import { ApprovalStatus } from '@orm/client'

const db = createPrismaClient()
const prefix = `public-catalog-fields-${randomUUID()}`

async function createFixtures() {
  return db.$transaction(async (tx) => {
    const developer = await tx.user.create({
      data: { clerkId: `${prefix}-developer`, email: `${prefix}-developer@example.invalid` },
    })
    const admin = await tx.user.create({
      data: { clerkId: `${prefix}-admin`, email: `${prefix}-admin@example.invalid` },
    })
    const emulator = await tx.emulator.create({ data: { name: prefix } })
    await tx.verifiedDeveloper.create({
      data: {
        userId: developer.id,
        emulatorId: emulator.id,
        verifiedBy: admin.id,
        notes: 'internal moderation note',
      },
    })
    const system = await tx.system.create({ data: { name: prefix } })
    const moderation = {
      submittedBy: developer.id,
      submittedAt: new Date(),
      approvedBy: admin.id,
      approvedAt: new Date(),
    }
    const approvedGame = await tx.game.create({
      data: {
        title: `${prefix} approved`,
        systemId: system.id,
        status: ApprovalStatus.APPROVED,
        ...moderation,
      },
    })
    await tx.game.createMany({
      data: [ApprovalStatus.PENDING, ApprovalStatus.REJECTED].map((status) => ({
        title: `${prefix} ${status}`,
        systemId: system.id,
        status,
        ...moderation,
      })),
    })
    return { developer, admin, emulator, system, approvedGame }
  })
}

let fixtures: Awaited<ReturnType<typeof createFixtures>> | undefined

describe('public catalog responses', () => {
  beforeAll(async () => {
    fixtures = await createFixtures()
  })

  afterAll(async () => {
    if (fixtures) {
      await db.game.deleteMany({ where: { systemId: fixtures.system.id } })
      await db.system.delete({ where: { id: fixtures.system.id } })
      await db.emulator.delete({ where: { id: fixtures.emulator.id } })
      await db.user.deleteMany({
        where: { id: { in: [fixtures.developer.id, fixtures.admin.id] } },
      })
    }
    await db.$disconnect()
  })

  it('shows verified developers without the verifier or moderation notes', async () => {
    const repository = new EmulatorsRepository(db)
    const detail = await repository.byId(fixtures!.emulator.id)
    const list = await repository.list({ search: prefix, limit: 20 })
    const listed = list.emulators.find((emulator) => emulator.id === fixtures!.emulator.id)

    const expected = [
      {
        id: expect.any(String),
        userId: fixtures!.developer.id,
        emulatorId: fixtures!.emulator.id,
        verifiedAt: expect.any(Date),
        user: { id: fixtures!.developer.id, name: null, profileImage: null },
      },
    ]
    expect(detail?.verifiedDevelopers).toEqual(expected)
    expect(listed && 'verifiedDevelopers' in listed ? listed.verifiedDevelopers : null).toEqual(
      expected,
    )
  })

  it('lists only approved games of a system, without moderation fields', async () => {
    const system = await new SystemsRepository(db).byIdWithApprovedGames(fixtures!.system.id)

    expect(system?._count.games).toBe(1)
    expect(system?.games.map((game) => game.id)).toEqual([fixtures!.approvedGame.id])
    for (const field of ['status', 'submittedBy', 'submittedAt', 'approvedBy', 'approvedAt']) {
      expect(system?.games[0]).not.toHaveProperty(field)
    }
  })
})
