import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ZodError } from 'zod'
import { GetReportHistorySchema } from '@/features/reports/history/shared/history.schemas'
import { prisma } from '@/server/db'
import { gameTitleWhere } from '@/server/persistence/title-search'
import { ApprovalStatus, Role } from '@orm'
import { reportHistoryRouter } from './history.router'

const database = vi.hoisted(() => ({
  listing: { findMany: vi.fn(), count: vi.fn(), groupBy: vi.fn() },
  pcListing: { findMany: vi.fn(), count: vi.fn(), groupBy: vi.fn() },
  notification: { findMany: vi.fn() },
}))
vi.mock('@/server/db', () => ({ prisma: database }))

const userId = '00000000-0000-4000-a000-000000000001'
const reportId = '00000000-0000-4000-a000-000000000002'
const report = {
  id: reportId,
  status: ApprovalStatus.REJECTED,
  createdAt: new Date('2026-11-01T12:00:00.000Z'),
  game: {
    id: '00000000-0000-4000-a000-000000000003',
    title: 'Mario Kart World',
    imageUrl: null,
    boxartUrl: null,
    bannerUrl: null,
    system: { id: '00000000-0000-4000-a000-000000000004', name: 'Nintendo Switch 2', key: null },
  },
  performance: { id: 1, label: 'Perfect', rank: 1, description: null },
  emulator: { name: 'NX' },
  processedNotes: 'Internal moderation note',
}

function caller(authenticated = true) {
  return reportHistoryRouter.createCaller({
    prisma,
    headers: new Headers(),
    session: authenticated
      ? {
          user: {
            id: userId,
            name: null,
            email: null,
            role: Role.USER,
            permissions: [],
            showNsfw: false,
          },
        }
      : null,
  })
}

beforeEach(() => {
  vi.resetAllMocks()
  database.listing.findMany.mockResolvedValue([
    { ...report, device: { modelName: 'Odin 2', brand: { name: 'AYN' } } },
  ])
  database.pcListing.findMany.mockResolvedValue([
    {
      ...report,
      cpu: { modelName: 'Ryzen 7', brand: { name: 'AMD' } },
      gpu: null,
      memorySize: 32,
    },
  ])
  database.notification.findMany.mockResolvedValue([])
  database.listing.count.mockResolvedValue(21)
  database.pcListing.count.mockResolvedValue(21)
})

describe.each(['handheld', 'pc'] as const)('%s report history', (kind) => {
  function queries() {
    return kind === 'handheld' ? database.listing : database.pcListing
  }

  it('requires authentication before reading either report table', async () => {
    await expect(caller(false).get({ kind })).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
    expect(database.listing.findMany).not.toHaveBeenCalled()
    expect(database.pcListing.findMany).not.toHaveBeenCalled()
  })

  it('rejects an unsafe pagination offset before querying either report table', async () => {
    await expect(
      caller().get({ kind, page: Number.MAX_SAFE_INTEGER, limit: 50 }),
    ).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    })
    expect(database.listing.findMany).not.toHaveBeenCalled()
    expect(database.pcListing.findMany).not.toHaveBeenCalled()
  })

  it('uses the session owner even when another user ID is supplied', async () => {
    const input = { kind, userId: reportId }
    const result = await caller().get(input)
    expect(queries().findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { authorId: userId, deletedAt: null } }),
    )
    expect(queries().count).toHaveBeenCalledWith({ where: { authorId: userId, deletedAt: null } })
    expect(result.items[0]).toMatchObject({
      game: { title: 'Mario Kart World', system: { name: 'Nintendo Switch 2' } },
      performance: { label: 'Perfect' },
      status: ApprovalStatus.REJECTED,
    })
    expect(result.items[0]).not.toHaveProperty('processedNotes')
    expect(result.items[0]).not.toHaveProperty('authorId')
  })

  it.each(Object.values(ApprovalStatus))(
    'filters %s submissions without losing ownership',
    async (status) => {
      await caller().get({ kind, status, search: ' Mario ' })
      const where = {
        authorId: userId,
        deletedAt: null,
        status,
        game: gameTitleWhere('Mario'),
      }
      expect(queries().findMany).toHaveBeenCalledWith(expect.objectContaining({ where }))
      expect(queries().count).toHaveBeenCalledWith({ where })
    },
  )

  it('paginates with deterministic ordering and bounded queries', async () => {
    const result = await caller().get({ kind, page: 2, limit: 20 })
    expect(queries().findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 20,
        take: 20,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
    )
    expect(result.pagination).toMatchObject({ page: 2, pages: 2, total: 21 })
  })
})

it('tells the author why a report was rejected, in the words of the newest notice', async () => {
  const params = { kind: 'reportRejected', report: { id: reportId } }
  database.notification.findMany.mockResolvedValue([
    { params: { ...params, reason: 'Old reason' } },
    { params: { ...params, reason: 'Driver version is missing' } },
    { params: null },
  ])
  const result = await caller().get({})
  expect(result.items[0]?.rejectionReason).toBe('Driver version is missing')
  expect(database.notification.findMany).toHaveBeenCalledWith(
    expect.objectContaining({ where: expect.objectContaining({ userId }) }),
  )
})

it('counts only the reports of the session owner that are not deleted', async () => {
  database.listing.groupBy.mockResolvedValue([
    { status: ApprovalStatus.APPROVED, _count: 20 },
    { status: ApprovalStatus.REJECTED, _count: 1 },
  ])
  database.pcListing.groupBy.mockResolvedValue([])
  await expect(caller(false).counts()).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
  await expect(caller().counts()).resolves.toEqual({
    handheld: { total: 21, byStatus: { APPROVED: 20, PENDING: 0, REJECTED: 1 } },
    pc: { total: 0, byStatus: { APPROVED: 0, PENDING: 0, REJECTED: 0 } },
  })
  const where = { authorId: userId, deletedAt: null }
  expect(database.listing.groupBy).toHaveBeenCalledWith(expect.objectContaining({ where }))
  expect(database.pcListing.groupBy).toHaveBeenCalledWith(expect.objectContaining({ where }))
})

it('formats PC hardware with and without a dedicated GPU', async () => {
  const integrated = await caller().get({ kind: 'pc' })
  expect(integrated.items[0]?.hardwareLabel).toBe('AMD Ryzen 7, Integrated Graphics, 32 GB')
  database.pcListing.findMany.mockResolvedValue([
    {
      ...report,
      cpu: { modelName: 'Ryzen 7', brand: { name: 'AMD' } },
      gpu: { modelName: 'RTX 4090', brand: { name: 'NVIDIA' } },
      memorySize: 32,
    },
  ])
  const dedicated = await caller().get({ kind: 'pc' })
  expect(dedicated.items[0]?.hardwareLabel).toBe('AMD Ryzen 7, NVIDIA RTX 4090, 32 GB')
})

it.each([
  { limit: 51 },
  { page: 0 },
  { page: Number.MAX_SAFE_INTEGER + 1 },
  { page: Number.MAX_SAFE_INTEGER, limit: 50 },
  { status: 'INVALID' },
  { kind: 'mobile' },
  { search: 'x'.repeat(101) },
])('rejects invalid history filters: %j', (input) =>
  expect(() => GetReportHistorySchema.parse(input)).toThrow(ZodError),
)

it('accepts an exactly representable offset at the pagination boundary', () => {
  const page = Math.floor(Number.MAX_SAFE_INTEGER / 50) + 1
  const input = GetReportHistorySchema.parse({ page, limit: 50 })
  expect(Number.isSafeInteger((input.page - 1) * input.limit)).toBe(true)
  expect(() => GetReportHistorySchema.parse({ page: page + 1, limit: 50 })).toThrow(ZodError)
})
