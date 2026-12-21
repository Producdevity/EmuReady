import { afterAll, describe, expect, it } from 'vitest'
import { GetSoCOptionsSchema, GetSoCsSchema } from '@/schemas/soc'
import { SoCsRepository } from '@/server/repositories/socs.repository'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('socs')
const { db, prefix } = fixtures
const repository = new SoCsRepository(db)

afterAll(fixtures.cleanup)

function createSoc(name: string, manufacturer = `${prefix}-Acme`) {
  return fixtures.createSoc({ name: `${prefix}-${name}`, manufacturer })
}

function socNames(socs: { name: string }[]) {
  return socs.map((soc) => soc.name.replace(`${prefix}-`, ''))
}

describe('listing SoCs', () => {
  it('pages by page number and reports the pagination of the full result', async () => {
    const search = `${prefix}-page`
    for (const letter of ['a', 'b', 'c', 'd', 'e']) await createSoc(`page-${letter}`)

    const second = await repository.list(GetSoCsSchema.parse({ search, page: 2, limit: 2 }))
    const last = await repository.list(GetSoCsSchema.parse({ search, page: 3, limit: 2 }))

    expect(socNames(second.socs)).toEqual(['page-c', 'page-d'])
    expect(second.pagination).toMatchObject({
      total: 5,
      page: 2,
      pages: 3,
      offset: 2,
      hasNextPage: true,
      hasPreviousPage: true,
    })
    expect(socNames(last.socs)).toEqual(['page-e'])
    expect(last.pagination.hasNextPage).toBe(false)
  })

  it('pages by offset, and a page number wins over an offset', async () => {
    const search = `${prefix}-offs`
    for (const letter of ['a', 'b', 'c', 'd', 'e']) await createSoc(`offs-${letter}`)

    const byOffset = await repository.list(GetSoCsSchema.parse({ search, offset: 3, limit: 2 }))
    const both = await repository.list(
      GetSoCsSchema.parse({ search, page: 1, offset: 4, limit: 2 }),
    )

    expect(socNames(byOffset.socs)).toEqual(['offs-d', 'offs-e'])
    expect(byOffset.pagination).toMatchObject({ page: 2, offset: 2 })
    expect(socNames(both.socs)).toEqual(['offs-a', 'offs-b'])
  })

  it('returns an empty page beyond the last result', async () => {
    await createSoc('beyond-a')

    const result = await repository.list(
      GetSoCsSchema.parse({ search: `${prefix}-beyond`, page: 5, limit: 10 }),
    )

    expect(result.socs).toEqual([])
    expect(result.pagination).toMatchObject({ total: 1, hasNextPage: false })
  })

  it('searches name, manufacturer, architecture and GPU model case-insensitively', async () => {
    const manufacturer = `${prefix}-Searchco`
    await fixtures.createSoc({ name: `${prefix}-s-name`, manufacturer: 'Other' })
    await fixtures.createSoc({ name: `${prefix}-s-maker`, manufacturer })
    await fixtures.createSoc({
      name: `${prefix}-s-arch`,
      manufacturer: 'Other',
      architecture: `${prefix}-ARMv9`,
    })
    await fixtures.createSoc({
      name: `${prefix}-s-gpu`,
      manufacturer: 'Other',
      gpuModel: `${prefix}-Adreno`,
    })

    const byName = await repository.list(GetSoCsSchema.parse({ search: `${prefix}-S-NAME` }))
    const byManufacturer = await repository.list(
      GetSoCsSchema.parse({ search: manufacturer.toUpperCase() }),
    )
    const byArchitecture = await repository.list(GetSoCsSchema.parse({ search: `${prefix}-armv9` }))
    const byGpu = await repository.list(GetSoCsSchema.parse({ search: `${prefix}-ADRENO` }))

    expect(socNames(byName.socs)).toEqual(['s-name'])
    expect(socNames(byManufacturer.socs)).toEqual(['s-maker'])
    expect(socNames(byArchitecture.socs)).toEqual(['s-arch'])
    expect(socNames(byGpu.socs)).toEqual(['s-gpu'])
  })

  it('sorts by name, manufacturer and device count in either direction', async () => {
    const search = `${prefix}-sort`
    const alpha = await createSoc('sort-alpha', `${prefix}-Zed`)
    const bravo = await createSoc('sort-bravo', `${prefix}-Yak`)
    const charlie = await createSoc('sort-charlie', `${prefix}-Xi`)
    await fixtures.createDevice({ socId: bravo.id })
    await fixtures.createDevice({ socId: charlie.id })
    await fixtures.createDevice({ socId: charlie.id })

    const sorted = async (sortField: 'name' | 'manufacturer' | 'devicesCount', desc: boolean) =>
      socNames(
        (
          await repository.list(
            GetSoCsSchema.parse({
              search,
              sortField,
              sortDirection: desc ? 'desc' : 'asc',
            }),
          )
        ).socs,
      )

    expect(await sorted('name', false)).toEqual(['sort-alpha', 'sort-bravo', 'sort-charlie'])
    expect(await sorted('name', true)).toEqual(['sort-charlie', 'sort-bravo', 'sort-alpha'])
    expect(await sorted('manufacturer', false)).toEqual([
      'sort-charlie',
      'sort-bravo',
      'sort-alpha',
    ])
    expect(await sorted('devicesCount', true)).toEqual(['sort-charlie', 'sort-bravo', 'sort-alpha'])
    expect(await sorted('devicesCount', false)).toEqual([
      'sort-alpha',
      'sort-bravo',
      'sort-charlie',
    ])
    const withCounts = (
      await repository.list(GetSoCsSchema.parse({ search, sortField: 'devicesCount' }))
    ).socs
    expect(withCounts.map((soc) => soc._count.devices)).toEqual([0, 1, 2])
    expect(alpha.id).toBe(withCounts[0]?.id)
  })
})

describe('SoC options', () => {
  it('matches every typed word against either the manufacturer or the name', async () => {
    const maker = `${prefix}-Qualcomm`
    await fixtures.createSoc({ name: `${prefix}-Snapdragon 8 Gen 3`, manufacturer: maker })
    await fixtures.createSoc({ name: `${prefix}-Snapdragon G3x`, manufacturer: maker })
    await fixtures.createSoc({ name: `${prefix}-Dimensity`, manufacturer: `${prefix}-MediaTek` })

    const both = await repository.options(
      GetSoCOptionsSchema.parse({ search: `  ${maker.toUpperCase()}   snapdragon gen ` }),
    )
    const makerOnly = await repository.options(GetSoCOptionsSchema.parse({ search: maker }))

    expect(socNames(both.socs)).toEqual(['Snapdragon 8 Gen 3'])
    expect(socNames(makerOnly.socs)).toEqual(['Snapdragon 8 Gen 3', 'Snapdragon G3x'])
  })

  it('does not filter on an empty search and orders by manufacturer then name', async () => {
    await fixtures.createSoc({ name: `${prefix}-o-b`, manufacturer: `${prefix}-o-two` })
    await fixtures.createSoc({ name: `${prefix}-o-z`, manufacturer: `${prefix}-o-one` })
    await fixtures.createSoc({ name: `${prefix}-o-a`, manufacturer: `${prefix}-o-two` })

    const result = await repository.options(GetSoCOptionsSchema.parse({ search: '', limit: 1000 }))

    const mine = result.socs.filter((soc) => soc.name.startsWith(`${prefix}-o-`))
    expect(socNames(mine)).toEqual(['o-z', 'o-a', 'o-b'])
  })

  it('reports whether more options exist beyond the limit and skips by offset', async () => {
    const search = `${prefix}-more`
    for (const letter of ['a', 'b', 'c']) await createSoc(`more-${letter}`)

    const first = await repository.options(GetSoCOptionsSchema.parse({ search, limit: 2 }))
    const exact = await repository.options(GetSoCOptionsSchema.parse({ search, limit: 3 }))
    const rest = await repository.options(
      GetSoCOptionsSchema.parse({ search, limit: 2, offset: 2 }),
    )

    expect(socNames(first.socs)).toEqual(['more-a', 'more-b'])
    expect(first.hasMore).toBe(true)
    expect(exact.socs).toHaveLength(3)
    expect(exact.hasMore).toBe(false)
    expect(socNames(rest.socs)).toEqual(['more-c'])
    expect(rest.hasMore).toBe(false)
  })

  it('returns only id, name and manufacturer', async () => {
    const soc = await createSoc('shape')

    const result = await repository.options(GetSoCOptionsSchema.parse({ search: soc.name }))

    expect(result.socs).toEqual([{ id: soc.id, name: soc.name, manufacturer: soc.manufacturer }])
  })
})

describe('reading SoCs', () => {
  it('loads SoCs by id and returns nothing for an empty list', async () => {
    const first = await createSoc('ids-a')
    const second = await createSoc('ids-b')

    const found = await repository.listByIds([first.id, second.id, crypto.randomUUID()])

    expect(found.map((soc) => soc.id).sort()).toEqual([first.id, second.id].sort())
    expect(await repository.listByIds([])).toEqual([])
    expect(await repository.byId(crypto.randomUUID())).toBeNull()
  })

  it('loads a SoC with its devices and their brands', async () => {
    const soc = await createSoc('with-devices')
    const device = await fixtures.createDevice({ socId: soc.id })
    const brand = await db.deviceBrand.findUniqueOrThrow({ where: { id: device.brandId } })

    const loaded = await repository.byIdWithDevices(soc.id)

    expect(loaded?.devices).toEqual([
      { id: device.id, modelName: device.modelName, brand: { name: brand.name } },
    ])
    expect(await repository.byIdWithDevices(crypto.randomUUID())).toBeNull()
  })

  it('lists manufacturers once each, sorted', async () => {
    await createSoc('maker-1', `${prefix}-maker-Beta`)
    await createSoc('maker-2', `${prefix}-maker-Beta`)
    await createSoc('maker-3', `${prefix}-maker-Alpha`)

    const manufacturers = await repository.listManufacturers()

    expect(manufacturers.filter((name) => name.startsWith(`${prefix}-maker-`))).toEqual([
      `${prefix}-maker-Alpha`,
      `${prefix}-maker-Beta`,
    ])
  })

  it('lists the SoCs of one manufacturer regardless of case, sorted by name', async () => {
    const maker = `${prefix}-Mfr`
    await createSoc('mfr-b', maker)
    await createSoc('mfr-a', maker)
    await createSoc('mfr-other', `${prefix}-Elsewhere`)

    const socs = await repository.listByManufacturer(maker.toUpperCase())

    expect(socNames(socs)).toEqual(['mfr-a', 'mfr-b'])
  })

  it('lists SoCs for mobile sorted by manufacturer then name', async () => {
    const a = await createSoc('mobile-b', `${prefix}-mob-2`)
    const b = await createSoc('mobile-a', `${prefix}-mob-2`)
    const c = await createSoc('mobile-c', `${prefix}-mob-1`)

    const socs = await repository.listForMobile()

    const mine = socs.filter((soc) => soc.name.startsWith(`${prefix}-mobile`))
    expect(mine.map((soc) => soc.id)).toEqual([c.id, b.id, a.id])
  })

  it('lists SoCs with counts, most devices first', async () => {
    const few = await createSoc('wc-few')
    const many = await createSoc('wc-many')
    await fixtures.createDevice({ socId: few.id })
    await fixtures.createDevice({ socId: many.id })
    await fixtures.createDevice({ socId: many.id })

    const socs = await repository.listWithCounts()

    const mine = socs.filter((soc) => soc.name.startsWith(`${prefix}-wc-`))
    expect(mine.map((soc) => [soc.id, soc._count.devices])).toEqual([
      [many.id, 2],
      [few.id, 1],
    ])
  })
})

describe('writing SoCs', () => {
  it('stores a new SoC', async () => {
    const created = await repository.create({
      name: `${prefix}-created`,
      manufacturer: 'Test',
      architecture: 'ARM64',
      processNode: '4nm',
      cpuCores: 8,
      gpuModel: null,
    })

    expect(await db.soC.findUnique({ where: { id: created.id } })).toMatchObject({
      name: `${prefix}-created`,
      architecture: 'ARM64',
      cpuCores: 8,
    })
  })

  it('rejects a name that differs from an existing SoC only by case', async () => {
    await createSoc('dup')

    await expect(
      repository.create({ name: `${prefix}-DUP`, manufacturer: 'Test' }),
    ).rejects.toMatchObject({ code: 'CONFLICT' })
  })

  it('renames a SoC, keeps its own name valid, and rejects another SoC name', async () => {
    const soc = await createSoc('upd')
    await createSoc('upd-taken')
    const input = { manufacturer: 'Test' }

    await repository.update(soc.id, { ...input, name: soc.name })
    await repository.update(soc.id, { ...input, name: `${prefix}-upd-new` })

    expect((await db.soC.findUniqueOrThrow({ where: { id: soc.id } })).name).toBe(
      `${prefix}-upd-new`,
    )
    await expect(repository.update(soc.id, { name: `${prefix}-UPD-TAKEN` })).rejects.toMatchObject({
      code: 'CONFLICT',
    })
    await expect(repository.update(crypto.randomUUID(), { name: 'x' })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
  })

  it('deletes an unused SoC and refuses one with devices', async () => {
    const unused = await createSoc('del-unused')
    const used = await createSoc('del-used')
    await fixtures.createDevice({ socId: used.id })

    await repository.delete(unused.id)
    await expect(repository.delete(used.id)).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    await expect(repository.delete(crypto.randomUUID())).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })

    expect(await db.soC.findUnique({ where: { id: unused.id } })).toBeNull()
    expect(await db.soC.findUnique({ where: { id: used.id } })).not.toBeNull()
    expect(await repository.existsByName(`${prefix}-DEL-USED`)).toBe(true)
    expect(await repository.existsByName(`${prefix}-del-used`, used.id)).toBe(false)
  })
})

describe('SoC statistics', () => {
  it('counts SoCs with and without devices', async () => {
    const before = await repository.stats()
    const withDevice = await createSoc('stats-with')
    await createSoc('stats-without')
    await fixtures.createDevice({ socId: withDevice.id })

    const after = await repository.stats()

    expect(after.withDevices - before.withDevices).toBe(1)
    expect(after.withoutDevices - before.withoutDevices).toBe(1)
    expect(after.total - before.total).toBe(2)
  })
})
