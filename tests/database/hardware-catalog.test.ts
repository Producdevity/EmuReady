import { randomUUID } from 'node:crypto'
import { afterAll, describe, expect, it } from 'vitest'
import { CpuRepository } from '@/features/hardware/cpu/server/cpu.repository'
import { cpuRouter } from '@/features/hardware/cpu/server/cpu.router'
import { GpuRepository } from '@/features/hardware/gpu/server/gpu.repository'
import { gpuRouter } from '@/features/hardware/gpu/server/gpu.router'
import { mobileCpusRouter } from '@/server/api/routers/mobile/cpus'
import { mobileGpusRouter } from '@/server/api/routers/mobile/gpus'
import { mobilePcListingsRouter } from '@/server/api/routers/mobile/pcListings'
import { PERMISSIONS } from '@/utils/permission-system'
import { type Prisma, Role } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('hardware-catalog')
const cpus = new CpuRepository(fixtures.db)
const gpus = new GpuRepository(fixtures.db)

const mobileContext = {
  prisma: fixtures.db,
  headers: new Headers(),
  session: null,
  apiKey: null,
  viewerId: null,
}
const mobileCpus = mobileCpusRouter.createCaller(mobileContext)
const mobileGpus = mobileGpusRouter.createCaller(mobileContext)
const mobilePcReports = mobilePcListingsRouter.createCaller(mobileContext)

function webContext(permissions: string[]) {
  const user = { id: randomUUID(), name: null, email: null, role: Role.ADMIN, showNsfw: false }
  return {
    prisma: fixtures.db,
    headers: new Headers(),
    session: { user: { ...user, permissions } },
  }
}

afterAll(fixtures.cleanup)

const hardware = [
  {
    kind: 'CPU',
    repository: cpus,
    within: (tx: Prisma.TransactionClient) => new CpuRepository(tx),
    options: async (filters: { brandId: string; limit: number; offset: number }) => {
      const { cpus: items, hasMore } = await cpus.options(filters)
      return { names: items.map((cpu) => cpu.modelName), hasMore }
    },
    report: (cpuId: string) => createPcReport({ cpuId }),
    mobile: {
      list: async (brandId: string) => (await mobileCpus.get({ brandId })).cpus,
      detail: (id: string) => mobileCpus.getById({ id }),
      reportFilter: async (brandId: string) => (await mobilePcReports.cpus({ brandId })).cpus,
    },
    web: {
      list: async (input: { brandId: string; page: number; limit: number }) => {
        const { cpus: items, pagination } = await cpuRouter.createCaller(webContext([])).get(input)
        return { items, pagination }
      },
      create: (permissions: string[], input: { brandId: string; modelName: string }) =>
        cpuRouter.createCaller(webContext(permissions)).create(input),
    },
  },
  {
    kind: 'GPU',
    repository: gpus,
    within: (tx: Prisma.TransactionClient) => new GpuRepository(tx),
    options: async (filters: { brandId: string; limit: number; offset: number }) => {
      const { gpus: items, hasMore } = await gpus.options(filters)
      return { names: items.map((gpu) => gpu.modelName), hasMore }
    },
    report: async (gpuId: string) =>
      createPcReport({ cpuId: (await fixtures.createCpu()).id, gpuId }),
    mobile: {
      list: async (brandId: string) => (await mobileGpus.get({ brandId })).gpus,
      detail: (id: string) => mobileGpus.getById({ id }),
      reportFilter: async (brandId: string) => (await mobilePcReports.gpus({ brandId })).gpus,
    },
    web: {
      list: async (input: { brandId: string; page: number; limit: number }) => {
        const { gpus: items, pagination } = await gpuRouter.createCaller(webContext([])).get(input)
        return { items, pagination }
      },
      create: (permissions: string[], input: { brandId: string; modelName: string }) =>
        gpuRouter.createCaller(webContext(permissions)).create(input),
    },
  },
]

async function createPcReport({ cpuId, gpuId }: { cpuId: string; gpuId?: string }) {
  const game = await fixtures.createGame()
  const author = await fixtures.createUser()
  return fixtures.createPcListing(
    await fixtures.createReportCatalog(),
    { gameId: game.id, cpuId },
    { gpuId, authorId: author.id },
  )
}

describe.each(hardware)(
  '$kind catalog',
  ({ kind, repository, within, options, report, mobile, web }) => {
    it('finds a model name of the same brand whatever its case', async () => {
      const brandId = (await fixtures.createBrand()).id
      const otherBrandId = (await fixtures.createBrand()).id
      const { id } = await repository.create({ brandId, modelName: 'Model X' })
      const conflict = (input: { brandId: string; excludeId?: string }) =>
        repository.findModelNameConflict({ modelName: 'mODEL x', ...input })

      expect(await conflict({ brandId })).toEqual({ id })
      expect(await conflict({ brandId, excludeId: id })).toBeNull()
      expect(await conflict({ brandId: otherBrandId })).toBeNull()
    })

    it('refuses a second row with the same brand and model name', async () => {
      const brandId = (await fixtures.createBrand()).id
      await repository.create({ brandId, modelName: 'Model X' })

      await expect(repository.create({ brandId, modelName: 'Model X' })).rejects.toThrow(
        `A ${kind} with model name "Model X" already exists for this brand`,
      )
    })

    it('pages options by name and says whether more follow', async () => {
      const brandId = (await fixtures.createBrand()).id
      for (const modelName of ['C', 'A', 'B']) await repository.create({ brandId, modelName })

      expect(await options({ brandId, limit: 2, offset: 0 })).toEqual({
        names: ['A', 'B'],
        hasMore: true,
      })
      expect(await options({ brandId, limit: 2, offset: 1 })).toEqual({
        names: ['B', 'C'],
        hasMore: false,
      })
    })

    it('counts models with and without reports', async () => {
      const brandId = (await fixtures.createBrand()).id

      await fixtures.rollback(async (tx) => {
        const transactional = within(tx)
        const before = await transactional.stats()
        await transactional.create({ brandId, modelName: 'Unused' })

        expect(await transactional.stats()).toEqual({
          total: before.total + 1,
          withListings: before.withListings,
          withoutListings: before.withoutListings + 1,
        })
      })
    })

    it('counts the reports that use a model, which keep it from being deleted', async () => {
      const brandId = (await fixtures.createBrand()).id
      const { id } = await repository.create({ brandId, modelName: 'Model X' })
      await report(id)

      expect(await repository.findDeleteGuardById(id)).toMatchObject({ _count: { pcListings: 1 } })
    })

    it('pages the admin list with the brand and report count of each model', async () => {
      const brand = await fixtures.createBrand()
      const brandId = brand.id
      const { id } = await repository.create({ brandId, modelName: 'B' })
      await repository.create({ brandId, modelName: 'A' })
      await report(id)

      expect(await web.list({ brandId, page: 2, limit: 1 })).toEqual({
        items: [
          { id, modelName: 'B', brand: { id: brandId, name: brand.name }, pcListingCount: 1 },
        ],
        pagination: {
          total: 2,
          pages: 2,
          page: 2,
          offset: 1,
          limit: 1,
          hasNextPage: false,
          hasPreviousPage: true,
        },
      })
    })

    it('adds a model with a tidied name, only with the permission to manage devices', async () => {
      const brandId = (await fixtures.createBrand()).id
      const input = { brandId, modelName: '  Model   X ' }

      await expect(web.create([], input)).rejects.toThrow('manage_devices')
      expect((await web.list({ brandId, page: 1, limit: 10 })).items).toEqual([])

      const created = await web.create([PERMISSIONS.MANAGE_DEVICES], input)
      expect(created).toMatchObject({ modelName: 'Model X', brand: { id: brandId } })
      expect((await web.list({ brandId, page: 1, limit: 10 })).items).toEqual([created])
    })

    it('gives the mobile app the model with its brand and report count', async () => {
      const brand = await fixtures.createBrand()
      const { id } = await repository.create({ brandId: brand.id, modelName: 'Model X' })
      await report(id)
      const model = {
        id,
        brandId: brand.id,
        modelName: 'Model X',
        createdAt: expect.any(Date),
        brand: { id: brand.id, name: brand.name },
      }

      expect(await mobile.list(brand.id)).toEqual([{ ...model, _count: { pcListings: 1 } }])
      expect(await mobile.detail(id)).toEqual({ ...model, _count: { pcListings: 1 } })
      expect(await mobile.reportFilter(brand.id)).toEqual([model])
      await expect(mobile.detail(brand.id)).rejects.toThrow(`${kind} not found`)
    })
  },
)
