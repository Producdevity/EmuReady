import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  CreateHandheldReportSchema,
  CreatePcReportSchema,
} from '@/features/reports/create/shared/report-create.schemas'
import {
  UpdateHandheldReportSchema,
  UpdatePcReportSchema,
} from '@/features/reports/edit/shared/report-edit.schemas'
import { prisma } from '@/server/db'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, type Listing, PcOs, type PcListing, type Prisma, Role } from '@orm'
import { adminRouter as handheldAdminRouter } from './listings/admin'
import { coreRouter as handheldRouter } from './listings/core'
import { mobileListingsRouter } from './mobile/listings'
import { mobilePcListingsRouter } from './mobile/pcListings'
import { adminRouter as pcAdminRouter } from './pcListings/admin'
import { coreRouter as pcRouter } from './pcListings/core'

const transaction = vi.hoisted(() =>
  vi.fn<(run: (client: Prisma.TransactionClient) => Promise<unknown>) => Promise<unknown>>(),
)
const queryRaw = vi.hoisted(() => vi.fn())
const models = vi.hoisted(() => ({
  listing: { findFirst: vi.fn(), findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
  pcListing: {
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn<(input: Prisma.PcListingUpdateArgs) => Promise<PcListing>>(),
  },
  performanceScale: { findUnique: vi.fn() },
  game: { findUnique: vi.fn() },
  emulator: { findUnique: vi.fn() },
  cpu: { findUnique: vi.fn() },
  gpu: { findUnique: vi.fn() },
  user: { findUnique: vi.fn() },
  customFieldDefinition: { findMany: vi.fn() },
  vote: { findUnique: vi.fn(), findMany: vi.fn() },
  pcListingVote: { findUnique: vi.fn(), findMany: vi.fn(), count: vi.fn() },
  userBlock: { findMany: vi.fn() },
  verifiedDeveloper: { findFirst: vi.fn(), findMany: vi.fn() },
  listingCustomFieldValue: { createMany: vi.fn() },
  pcListingCustomFieldValue: { createMany: vi.fn() },
}))
vi.mock('@/server/db', () => ({
  prisma: { ...models, $transaction: transaction, $queryRaw: queryRaw },
}))
vi.mock('@/server/utils/spam-check', () => ({
  SpamCheckService: class {
    check = vi.fn()
  },
}))

const ownerId = '00000000-0000-4000-8000-000000000001'
const id = '00000000-0000-4000-8000-000000000002'
const gameId = '00000000-0000-4000-8000-000000000003'
const deviceId = '00000000-0000-4000-8000-000000000004'
const emulatorId = '00000000-0000-4000-8000-000000000005'
const cpuId = '00000000-0000-4000-8000-000000000006'
const date = new Date('2026-01-01T00:00:00Z')
const handheldInput = { gameId, deviceId, emulatorId, performanceId: 2 }
const pcInput = {
  gameId,
  cpuId,
  emulatorId,
  performanceId: 2,
  memorySize: 16,
  os: PcOs.LINUX,
  osVersion: 'Test release',
}
const reportFields = {
  id,
  gameId,
  emulatorId,
  performanceId: 2,
  authorId: ownerId,
  notes: null,
  status: ApprovalStatus.PENDING,
  createdAt: date,
  processedAt: null,
  processedNotes: null,
  processedByUserId: null,
  deletedAt: null,
  deletedById: null,
  deletionReason: null,
  deletionNote: null,
  pinnedCommentId: null,
  pinnedByUserId: null,
  pinnedAt: null,
  upvoteCount: 0,
  downvoteCount: 0,
  voteCount: 0,
  successRate: 0,
} satisfies Omit<Listing, 'deviceId'>
const report = { ...reportFields, deviceId } satisfies Listing
const pcReport = {
  ...reportFields,
  cpuId,
  gpuId: null,
  memorySize: 16,
  os: PcOs.LINUX,
  osVersion: 'Test release',
  updatedAt: date,
} satisfies PcListing
const context = {
  prisma,
  headers: new Headers(),
  session: {
    user: {
      id: ownerId,
      role: Role.USER,
      permissions: [PERMISSIONS.CREATE_LISTING],
      name: null,
      email: null,
      showNsfw: false,
    },
  },
}
const adminContext = {
  ...context,
  session: {
    user: {
      ...context.session.user,
      role: Role.ADMIN,
      permissions: [PERMISSIONS.APPROVE_LISTINGS],
    },
  },
}
const handheld = handheldRouter.createCaller(context)
const pc = pcRouter.createCaller(context)
const mobileHandheld = mobileListingsRouter.createCaller({
  ...context,
  apiKey: null,
  viewerId: context.session.user.id,
})
const mobilePc = mobilePcListingsRouter.createCaller({
  ...context,
  apiKey: null,
  viewerId: context.session.user.id,
})
const handheldAdmin = handheldAdminRouter.createCaller(adminContext)
const pcAdmin = pcAdminRouter.createCaller(adminContext)
const writes = [
  {
    name: 'web handheld create',
    run: (performanceId: number) => handheld.create({ ...handheldInput, performanceId }),
  },
  {
    name: 'mobile handheld create',
    run: (performanceId: number) => mobileHandheld.create({ ...handheldInput, performanceId }),
  },
  {
    name: 'web PC create',
    run: (performanceId: number) => pc.create({ ...pcInput, performanceId }),
  },
  {
    name: 'mobile PC create',
    run: (performanceId: number) => mobilePc.create({ ...pcInput, performanceId }),
  },
  {
    name: 'web handheld update',
    run: (performanceId: number) => handheld.update({ id, performanceId }),
  },
  {
    name: 'mobile handheld update',
    run: (performanceId: number) => mobileHandheld.update({ id, performanceId }),
  },
  {
    name: 'web PC update',
    run: (performanceId: number) => pc.update({ id, ...pcInput, performanceId }),
  },
  {
    name: 'mobile PC update',
    run: (performanceId: number) => mobilePc.update({ id, performanceId }),
  },
  {
    name: 'admin handheld update',
    run: (performanceId: number) =>
      handheldAdmin.updateAdmin({
        id,
        ...handheldInput,
        performanceId,
        status: ApprovalStatus.PENDING,
      }),
  },
  {
    name: 'admin PC update',
    run: (performanceId: number) =>
      pcAdmin.updateAdmin({ id, ...pcInput, performanceId, status: ApprovalStatus.PENDING }),
  },
]

beforeEach(() => {
  vi.clearAllMocks()
  transaction.mockImplementation((run) => run(prisma))
  models.listing.findUnique.mockResolvedValue(report)
  models.listing.create.mockResolvedValue(report)
  models.listing.update.mockResolvedValue(report)
  models.pcListing.findFirst.mockResolvedValue(null)
  models.pcListing.findUnique.mockResolvedValue(pcReport)
  models.pcListing.create.mockResolvedValue(pcReport)
  models.pcListing.update.mockResolvedValue(pcReport)
  models.performanceScale.findUnique.mockResolvedValue({
    id: 2,
    label: 'Playable',
    rank: 2,
    description: null,
  })
  models.game.findUnique.mockResolvedValue({ id: gameId, systemId: id })
  models.emulator.findUnique.mockResolvedValue({ id: emulatorId, systems: [{ id }] })
  models.cpu.findUnique.mockResolvedValue({
    id: cpuId,
    brandId: id,
    modelName: 'Test CPU',
    createdAt: date,
  })
  models.user.findUnique.mockResolvedValue({ id: ownerId, trustScore: 0 })
  models.customFieldDefinition.findMany.mockResolvedValue([])
})

function expectNoDatabaseCalls() {
  expect(transaction).not.toHaveBeenCalled()
  expect(queryRaw).not.toHaveBeenCalled()
  for (const model of Object.values(models)) {
    for (const operation of Object.values(model)) expect(operation).not.toHaveBeenCalled()
  }
}

describe.each(writes)('$name performance input', (write) => {
  it.each([1.5, Infinity, NaN, 2_147_483_648, -2_147_483_649, Number.MAX_SAFE_INTEGER])(
    'rejects the unpersistable performance ID %s before database access',
    async (performanceId) => {
      await expect(write.run(performanceId)).rejects.toMatchObject({ code: 'BAD_REQUEST' })
      expectNoDatabaseCalls()
    },
  )
})

function mockUpdatedReports() {
  const brand = { id: gameId, name: 'Brand' }
  const relations = {
    updatedAt: date,
    author: null,
    game: {
      id: gameId,
      title: 'Game',
      imageUrl: null,
      boxartUrl: null,
      bannerUrl: null,
      system: { id: gameId, name: 'System', key: 'system' },
    },
    emulator: { id: emulatorId, name: 'Emulator', logo: null },
    performance: { id: 2, label: 'Playable', rank: 2, description: null },
    customFieldValues: [],
    developerVerifications: [],
    _count: { comments: 0, votes: 0 },
  }
  models.userBlock.findMany.mockResolvedValue([])
  models.vote.findMany.mockResolvedValue([])
  models.verifiedDeveloper.findMany.mockResolvedValue([])
  models.pcListingVote.findMany.mockResolvedValue([])
  models.pcListingVote.count.mockResolvedValue(0)
  models.listing.findFirst.mockResolvedValue({
    ...report,
    ...relations,
    device: { id: deviceId, modelName: 'Device', brand, soc: null },
  })
  models.pcListing.findFirst.mockResolvedValue({
    ...pcReport,
    ...relations,
    cpu: { id: cpuId, modelName: 'CPU', brand },
    gpu: null,
  })
}

describe('valid report updates', () => {
  it('keeps valid web and mobile update DTOs', async () => {
    mockUpdatedReports()
    expect(await handheld.update({ id, performanceId: 2 })).toEqual({ id })
    expect(await mobileHandheld.update({ id, performanceId: 2 })).toMatchObject({ id })
    expect(await pc.update({ id, ...pcInput })).toEqual({ id })
    expect(await mobilePc.update({ id, performanceId: 2, memorySize: 16 })).toMatchObject({ id })
    expect(models.pcListing.update).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ performanceId: 2, memorySize: 16 }),
      }),
    )
  })

  it('retains ownership checks before web and mobile report updates', async () => {
    const authorId = '00000000-0000-4000-8000-000000000099'
    models.listing.findUnique.mockResolvedValue({ ...report, authorId })
    models.pcListing.findUnique.mockResolvedValue({ ...pcReport, authorId })
    await Promise.all(
      [
        handheld.update({ id, performanceId: 2 }),
        mobileHandheld.update({ id, performanceId: 2 }),
        pc.update({ id, ...pcInput }),
        mobilePc.update({ id, performanceId: 2 }),
      ].map((result) => expect(result).rejects.toMatchObject({ code: 'FORBIDDEN' })),
    )
    expect(models.listing.update).not.toHaveBeenCalled()
    expect(models.pcListing.update).not.toHaveBeenCalled()
  })

  it.each([8.5, 0, 257, Infinity, NaN])(
    'rejects mobile PC memory size %s before database access',
    async (memorySize) => {
      await expect(mobilePc.update({ id, memorySize })).rejects.toMatchObject({
        code: 'BAD_REQUEST',
      })
      expectNoDatabaseCalls()
    },
  )

  it('preserves a mobile PC edit that omits numeric fields', async () => {
    mockUpdatedReports()
    await mobilePc.update({ id, notes: 'Updated notes' })
    expect(models.pcListing.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ notes: 'Updated notes' }) }),
    )
    const data = models.pcListing.update.mock.calls[0]?.[0].data
    expect(data?.performanceId).toBeUndefined()
    expect(data?.memorySize).toBeUndefined()
  })

  it.each([1, 256])(
    'preserves the inclusive memory boundary %s through schema and persistence',
    async (memorySize) => {
      expect(CreatePcReportSchema.parse({ ...pcInput, memorySize }).memorySize).toBe(memorySize)
      mockUpdatedReports()
      await mobilePc.update({ id, memorySize })
      expect(models.pcListing.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ memorySize }) }),
      )
    },
  )
})

it.each([-2_147_483_648, -1, 0, 2_147_483_647])(
  'preserves representable signed performance ID %s',
  (performanceId) => {
    expect(
      CreateHandheldReportSchema.parse({ ...handheldInput, performanceId }).performanceId,
    ).toBe(performanceId)
    expect(CreatePcReportSchema.parse({ ...pcInput, performanceId }).performanceId).toBe(
      performanceId,
    )
  },
)

it.each([
  { name: 'handheld', schema: UpdateHandheldReportSchema, input: { id } },
  { name: 'PC', schema: UpdatePcReportSchema, input: { id, ...pcInput } },
])('takes the performance ID of a $name update as a number only', ({ schema, input }) => {
  expect(schema.safeParse({ ...input, performanceId: 2 }).success).toBe(true)
  expect(schema.safeParse({ ...input, performanceId: '2' }).success).toBe(false)
})
