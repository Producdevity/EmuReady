import { describe, expect, it } from 'vitest'
import { hardwareCatalog } from '../../prisma/seeders/hardware/catalog'

function duplicates(keys: string[]) {
  return keys.filter((key, index) => keys.indexOf(key) !== index)
}

describe('hardware catalog', () => {
  it('names an existing SoC on every device that has one', () => {
    const socNames = new Set(hardwareCatalog.socs.map((soc) => soc.name))
    expect(
      hardwareCatalog.devices.filter((device) => device.soc !== null && !socNames.has(device.soc)),
    ).toEqual([])
  })

  it('lists each SoC, device, CPU and GPU once', () => {
    const part = (row: { brand: string; model: string }) => `${row.brand}|${row.model}`
    expect(duplicates(hardwareCatalog.socs.map((soc) => soc.name))).toEqual([])
    expect(duplicates(hardwareCatalog.devices.map(part))).toEqual([])
    expect(duplicates(hardwareCatalog.cpus.map(part))).toEqual([])
    expect(duplicates(hardwareCatalog.gpus.map(part))).toEqual([])
  })
})
