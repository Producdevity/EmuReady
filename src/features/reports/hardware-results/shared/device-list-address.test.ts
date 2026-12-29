import { describe, expect, it } from 'vitest'
import { getDeviceListInput, readDeviceList } from './device-list-address'

function read(query: string) {
  const address = readDeviceList(new URLSearchParams(query))
  return { grouping: address.grouping, ...getDeviceListInput(address) }
}

describe('the address of the device list', () => {
  it.each([
    ['', { grouping: 'brand', order: 'reports', page: 1 }],
    ['brand=ayn&page=2', { grouping: 'brand', brand: 'ayn', page: 2 }],
    ['chip=snapdragon-865', { grouping: 'chip', chip: 'snapdragon-865' }],
    ['by=chip', { grouping: 'chip', chip: undefined }],
    ['view=az', { order: 'name' }],
    ['search=%20odin%20', { search: 'odin' }],
    ['page=nonsense&brand=', { page: 1, brand: undefined }],
  ])('reads "%s"', (query, input) => {
    expect(read(query)).toMatchObject(input)
  })

  it('lists the chip when the address names a brand as well', () => {
    expect(read('brand=ayn&chip=snapdragon-865')).toMatchObject({
      brand: undefined,
      chip: 'snapdragon-865',
    })
  })
})
