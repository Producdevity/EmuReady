import { afterAll, expect, it, vi } from 'vitest'
import { reportHistoryRouter } from '@/features/reports/history/server/history.router'
import { ApprovalStatus, CustomFieldType, type User } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

const fixtures = createRepositoryFixtures('last-reports')
const { db } = fixtures

afterAll(fixtures.cleanup)

function history(user: User | null) {
  return reportHistoryRouter.createCaller({
    prisma: db,
    headers: new Headers(),
    session: user ? { user: { ...user, permissions: [], showNsfw: false } } : null,
  })
}

function lastReports(user: User | null) {
  return history(user).lastReports()
}

it('reads the newest own report of each kind with its answers', async () => {
  const [catalog, game, device, cpu, author, other] = await Promise.all([
    fixtures.createReportCatalog(),
    fixtures.createGame(),
    fixtures.createDevice(),
    fixtures.createCpu(),
    fixtures.createUser(),
    fixtures.createUser(),
  ])
  const field = await db.customFieldDefinition.create({
    data: {
      emulatorId: catalog.emulator.id,
      name: fixtures.nextName('driver'),
      label: 'Driver',
      type: CustomFieldType.TEXT,
    },
  })
  const target = { gameId: game.id, deviceId: device.id }
  const at = (day: number) => new Date(`2026-12-0${day}T12:00:00Z`)
  await fixtures.createListing(catalog, target, { authorId: author.id, createdAt: at(1) })
  const newest = await fixtures.createListing(catalog, target, {
    authorId: author.id,
    createdAt: at(2),
    status: ApprovalStatus.PENDING,
  })
  await db.listingCustomFieldValue.create({
    data: { listingId: newest.id, customFieldDefinitionId: field.id, value: 'Turnip v25.3' },
  })
  const deleted = { authorId: author.id, createdAt: at(3), deletedAt: at(4) }
  await fixtures.createListing(catalog, target, deleted)
  await fixtures.createListing(catalog, target, { authorId: other.id, createdAt: at(5) })

  await expect(lastReports(author)).resolves.toMatchObject({
    handheld: {
      createdAt: at(2),
      emulator: { id: catalog.emulator.id, systems: [] },
      device: { id: device.id },
      customFieldValues: [{ value: 'Turnip v25.3', customFieldDefinition: { id: field.id } }],
    },
    pc: null,
  })

  await fixtures.createPcListing(
    catalog,
    { gameId: game.id, cpuId: cpu.id },
    { authorId: author.id },
  )
  await expect(lastReports(author)).resolves.toMatchObject({
    pc: { cpu: { id: cpu.id }, gpu: null, memorySize: 16 },
  })
  await expect(lastReports(null)).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
})

it('searches own reports by game, and finds none for signs alone', async () => {
  const [catalog, game, device, cpu, author] = await Promise.all([
    fixtures.createReportCatalog(),
    fixtures.createGame({ title: 'Dragon Ball' }),
    fixtures.createDevice(),
    fixtures.createCpu(),
    fixtures.createUser(),
  ])
  const options = { authorId: author.id }
  await fixtures.createListing(catalog, { gameId: game.id, deviceId: device.id }, options)
  await fixtures.createPcListing(catalog, { gameId: game.id, cpuId: cpu.id }, options)

  for (const kind of ['handheld', 'pc'] as const) {
    const totalFor = async (search: string) =>
      (await history(author).get({ kind, search })).pagination.total

    expect(await totalFor('dragonball')).toBe(1)
    expect(await totalFor(' ')).toBe(1)
    expect(await totalFor('nba')).toBe(0)
    expect(await totalFor('!!!')).toBe(0)
  }
})
