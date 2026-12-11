import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { NotificationEventType, NotificationSubjectType, PcOs, Role } from '@orm'
import { ListingsRepository } from './listings.repository'
import { PcListingsRepository } from './pc-listings.repository'

vi.unmock('@orm')
vi.unmock('@orm/client')
const database = vi.hoisted(() => {
  const models = () => ({
    notificationEvent: { create: vi.fn() },
    customFieldDefinition: { findMany: vi.fn() },
    listingCustomFieldValue: { createMany: vi.fn() },
    pcListingCustomFieldValue: { createMany: vi.fn() },
    game: { findUnique: vi.fn() },
    cpu: { findUnique: vi.fn() },
    emulator: { findUnique: vi.fn() },
    performanceScale: { findUnique: vi.fn() },
    listing: { create: vi.fn() },
    pcListing: { findFirst: vi.fn(), findUnique: vi.fn(), create: vi.fn() },
  })
  const tx = models()
  return { tx, root: { ...models(), $transaction: vi.fn() } }
})
vi.mock('@/server/db', () => ({ prisma: database.root }))
const canUserAutoApprove = vi.hoisted(() => vi.fn())
vi.mock('@/lib/trust/service', () => ({ canUserAutoApprove }))

beforeEach(() => {
  vi.clearAllMocks()
  database.root.$transaction.mockImplementation(
    (operation: (tx: typeof database.tx) => Promise<unknown>) => operation(database.tx),
  )
  for (const client of [database.root, database.tx]) {
    client.notificationEvent.create.mockResolvedValue({ id: 'event-1' })
    client.customFieldDefinition.findMany.mockResolvedValue([])
    client.game.findUnique.mockResolvedValue({ id: 'game-1', systemId: 'system-1' })
    client.cpu.findUnique.mockResolvedValue({ id: 'cpu-1' })
    client.emulator.findUnique.mockResolvedValue({
      id: 'emulator-1',
      systems: [{ id: 'system-1' }],
    })
    client.performanceScale.findUnique.mockResolvedValue({ id: 1 })
    client.listing.create.mockImplementation(async (input: { data: { status: string } }) => ({
      id: 'listing-1',
      status: input.data.status,
    }))
    client.pcListing.findFirst.mockResolvedValue(null)
    client.pcListing.findUnique.mockResolvedValue({ id: 'pc-1' })
    client.pcListing.create.mockImplementation(async (input: { data: { status: string } }) => ({
      id: 'pc-1',
      status: input.data.status,
    }))
  }
})

const reports = {
  handheld: {
    subjectType: NotificationSubjectType.LISTING,
    subjectId: 'listing-1',
    create: (userRole: Role) =>
      new ListingsRepository(prisma).create({
        authorId: 'author-1',
        userRole,
        gameId: 'game-1',
        deviceId: 'device-1',
        emulatorId: 'emulator-1',
        performanceId: 1,
      }),
  },
  pc: {
    subjectType: NotificationSubjectType.PC_LISTING,
    subjectId: 'pc-1',
    create: (userRole: Role) =>
      new PcListingsRepository(prisma).create({
        authorId: 'author-1',
        userRole,
        gameId: 'game-1',
        cpuId: 'cpu-1',
        emulatorId: 'emulator-1',
        performanceId: 1,
        memorySize: 16,
        os: PcOs.LINUX,
        osVersion: '6.8',
      }),
  },
}

describe.each(['handheld', 'pc'] as const)('creating a %s report', (reportType) => {
  const report = reports[reportType]

  it.each([
    ['a trusted user', Role.USER, true],
    ['an author', Role.AUTHOR, false],
  ])('publishes the report in the create transaction for %s', async (_name, role, trusted) => {
    canUserAutoApprove.mockResolvedValue(trusted)

    await report.create(role)

    expect(database.tx.notificationEvent.create).toHaveBeenCalledExactlyOnceWith({
      data: {
        type: NotificationEventType.LISTING_PUBLISHED,
        actorId: 'author-1',
        subjectType: report.subjectType,
        subjectId: report.subjectId,
        params: {},
      },
      select: { id: true },
    })
    expect(database.root.notificationEvent.create).not.toHaveBeenCalled()
  })

  it('records nothing for a report that waits for moderation', async () => {
    canUserAutoApprove.mockResolvedValue(false)

    await report.create(Role.USER)

    expect(database.tx.notificationEvent.create).not.toHaveBeenCalled()
    expect(database.root.notificationEvent.create).not.toHaveBeenCalled()
  })
})
