import { afterAll, describe, expect, it } from 'vitest'
import { createSocSearchService } from '@/features/hardware/soc/server/soc-search.service'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('soc-search')
const { db, prefix } = fixtures
const service = createSocSearchService(db)

afterAll(fixtures.cleanup)

function createSoc(name: string, manufacturer = 'Maker') {
  return fixtures.createSoc({
    name: `${prefix}-${name}`,
    manufacturer: `${prefix}-${manufacturer}`,
  })
}

function socNames(socs: { name: string }[]) {
  return socs.map((soc) => soc.name.replace(`${prefix}-`, ''))
}

describe('searching SoCs', () => {
  it('matches names and manufacturers case-insensitively by prefix', async () => {
    await createSoc('prefix-one', 'Zeta')
    await createSoc('other', 'Prefixed')
    await createSoc('unrelated', 'Alpha')

    const byName = await service.list({
      search: `${prefix}-PREFIX-o`.toUpperCase(),
      limit: 20,
      offset: 0,
    })
    const byManufacturer = await service.list({
      search: `${prefix}-prefixed`,
      limit: 20,
      offset: 0,
    })

    expect(socNames(byName.socs)).toEqual(['prefix-one'])
    expect(socNames(byManufacturer.socs)).toEqual(['other'])
  })

  it('matches inside a name only from three characters', async () => {
    await createSoc('zq9-core')

    const short = await service.list({ search: 'zq', limit: 20, offset: 0 })
    const long = await service.list({ search: 'zq9', limit: 20, offset: 0 })

    expect(socNames(short.socs).filter((name) => name === 'zq9-core')).toEqual([])
    expect(socNames(long.socs)).toContain('zq9-core')
  })

  it('orders by manufacturer and then name unless a field and direction are given', async () => {
    const search = `${prefix}-ord`
    await createSoc('ord-b', 'Maker-2')
    await createSoc('ord-a', 'Maker-2')
    await createSoc('ord-c', 'Maker-1')

    const byDefault = await service.list({ search, limit: 20, offset: 0 })
    const directionOnly = await service.list({
      search,
      sortDirection: 'desc',
      limit: 20,
      offset: 0,
    })
    const byNameDesc = await service.list({
      search,
      sortField: 'name',
      sortDirection: 'desc',
      limit: 20,
      offset: 0,
    })
    const byManufacturerDesc = await service.list({
      search,
      sortField: 'manufacturer',
      sortDirection: 'desc',
      limit: 20,
      offset: 0,
    })
    const byDeviceCount = await service.list({
      search,
      sortField: 'devicesCount',
      sortDirection: 'desc',
      limit: 20,
      offset: 0,
    })

    expect(socNames(byDefault.socs)).toEqual(['ord-c', 'ord-a', 'ord-b'])
    expect(socNames(directionOnly.socs)).toEqual(['ord-c', 'ord-a', 'ord-b'])
    expect(socNames(byNameDesc.socs)).toEqual(['ord-c', 'ord-b', 'ord-a'])
    expect(socNames(byManufacturerDesc.socs).slice(0, 2).sort()).toEqual(['ord-a', 'ord-b'])
    expect(socNames(byDeviceCount.socs)).toEqual(['ord-c', 'ord-a', 'ord-b'])
  })

  it('pages by page number or offset and reports the pagination of the full result', async () => {
    const search = `${prefix}-pg`
    for (const letter of ['a', 'b', 'c', 'd', 'e']) await createSoc(`pg-${letter}`)

    const second = await service.list({ search, page: 2, limit: 2, offset: 0 })
    const byOffset = await service.list({ search, limit: 2, offset: 4 })
    const both = await service.list({ search, page: 1, limit: 2, offset: 4 })

    expect(socNames(second.socs)).toEqual(['pg-c', 'pg-d'])
    expect(second.pagination).toMatchObject({
      total: 5,
      page: 2,
      pages: 3,
      offset: 2,
      hasNextPage: true,
      hasPreviousPage: true,
    })
    expect(socNames(byOffset.socs)).toEqual(['pg-e'])
    expect(byOffset.pagination).toMatchObject({ page: 3, hasNextPage: false })
    expect(socNames(both.socs)).toEqual(['pg-a', 'pg-b'])
  })
})

describe('reading a SoC', () => {
  it('returns every column of the SoC', async () => {
    const created = await fixtures.createSoc({
      architecture: 'ARM64',
      processNode: '5nm',
      cpuCores: 8,
      gpuModel: 'Adreno',
    })

    await expect(service.byId(created.id)).resolves.toEqual(created)
  })

  it('reports an unknown SoC as not found', async () => {
    await expect(service.byId(crypto.randomUUID())).rejects.toMatchObject({ kind: 'NOT_FOUND' })
  })
})
