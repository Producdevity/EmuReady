import { fetchRequestHandler } from '@trpc/server/adapters/fetch'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GetPendingGamesSchema } from '@/schemas/game'
import { prisma } from '@/server/db'
import { PERMISSIONS } from '@/utils/permission-system'
import { Role } from '@orm'
import { deviceBrandsRouter } from './deviceBrands'
import { emulatorsRouter } from './emulators'
import { gamesRouter } from './games'
import { listingReportsRouter } from './listingReports'
import { pcListingReportsRouter } from './pcListingReports'

const models = vi.hoisted(() => ({
  deviceBrand: { findMany: vi.fn(), count: vi.fn() },
  emulator: { findMany: vi.fn(), count: vi.fn() },
  game: { findMany: vi.fn(), count: vi.fn() },
  listingReport: { findMany: vi.fn(), count: vi.fn() },
  pcListingReport: { findMany: vi.fn(), count: vi.fn() },
}))
const transaction = vi.hoisted(() => vi.fn())
vi.mock('@/server/db', () => ({ prisma: { ...models, $transaction: transaction } }))

const id = '00000000-0000-4000-8000-000000000001'
const context = {
  prisma,
  headers: new Headers(),
  session: {
    user: {
      id,
      role: Role.SUPER_ADMIN,
      permissions: Object.values(PERMISSIONS),
      name: null,
      email: null,
      showNsfw: false,
    },
  },
}
const brands = deviceBrandsRouter.createCaller(context)
const emulators = emulatorsRouter.createCaller(context)
const games = gamesRouter.createCaller(context)

beforeEach(() => {
  vi.clearAllMocks()
  for (const model of Object.values(models)) {
    model.findMany.mockResolvedValue([])
    model.count.mockResolvedValue(0)
  }
})

function expectNoDatabaseCalls() {
  expect(transaction).not.toHaveBeenCalled()
  for (const model of Object.values(models)) {
    for (const operation of Object.values(model)) expect(operation).not.toHaveBeenCalled()
  }
}

describe('legacy pagination forwarding', () => {
  it('preserves brand defaults, large safe values and reverse take', async () => {
    await brands.get()
    expect(models.deviceBrand.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ take: 50 }),
    )
    await brands.get({ limit: 2_147_483_648 })
    expect(models.deviceBrand.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ take: 2_147_483_648 }),
    )
    await brands.get({ limit: -5 })
    expect(models.deviceBrand.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ take: -5 }),
    )
  })

  it('lets page win over offset for emulators', async () => {
    await emulators.get({ offset: 7, page: 2, limit: 5 })
    expect(models.emulator.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ skip: 5, take: 5 }),
    )
    await emulators.get({ offset: 2_147_483_648, limit: 5 })
    expect(models.emulator.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ skip: 2_147_483_648, take: 5 }),
    )
  })

  it('refuses an emulator limit above the maximum', async () => {
    await expect(emulators.get({ page: 1, limit: 101 })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    })
    expectNoDatabaseCalls()
  })

  it('applies the pending-games defaults whether the input is omitted or empty', async () => {
    expect(GetPendingGamesSchema.parse(undefined)).toMatchObject({ limit: 20, offset: 0 })
    expect(GetPendingGamesSchema.parse({})).toMatchObject({ limit: 20, offset: 0 })
    await games.getPendingGames()
    expect(models.game.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ take: 20, skip: 0 }),
    )
    await games.getPendingGames({})
    expect(models.game.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ take: 20, skip: 0 }),
    )
  })

  it('retains numeric-string coercion in report moderation inputs', async () => {
    const url = new URL('http://localhost/trpc/get')
    url.searchParams.set('input', JSON.stringify({ json: { page: '2', limit: '5' } }))
    const handheldResponse = await fetchRequestHandler({
      endpoint: '/trpc',
      req: new Request(url),
      router: listingReportsRouter,
      createContext: () => context,
    })
    expect(handheldResponse.status).toBe(200)
    expect(models.listingReport.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ skip: 5, take: 5 }),
    )
    const pcResponse = await fetchRequestHandler({
      endpoint: '/trpc',
      req: new Request(url),
      router: pcListingReportsRouter,
      createContext: () => context,
    })
    expect(pcResponse.status).toBe(200)
    expect(models.pcListingReport.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ skip: 5, take: 5 }),
    )
  })
})
