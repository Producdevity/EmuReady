import { describe, expect, it, vi } from 'vitest'
import { recognizeDevice } from './device-recognition.service'

const POCKET_5 = {
  id: 'pocket-5',
  brandName: 'Retroid',
  modelName: 'Pocket 5',
  socName: 'Snapdragon 865',
  listingsCount: 1202,
}

function repositoryWith(devices: (typeof POCKET_5)[]) {
  return {
    listNames: vi.fn(async () => devices),
    listSummaries: vi.fn(async (ids: string[]) =>
      devices.filter((device) => ids.includes(device.id)),
    ),
  }
}

describe('recognizeDevice', () => {
  it('returns the details of the device', async () => {
    const result = await recognizeDevice(repositoryWith([POCKET_5]), {
      manufacturer: 'Retroid',
      model: 'Retroid Pocket 5',
    })
    expect(result).toEqual({ isCertain: true, devices: [POCKET_5] })
  })

  it('does not ask for details when no device matches', async () => {
    const repository = repositoryWith([POCKET_5])
    const result = await recognizeDevice(repository, { manufacturer: 'Acme', model: 'X1' })
    expect(result).toEqual({ isCertain: false, devices: [] })
    expect(repository.listSummaries).not.toHaveBeenCalled()
  })
})
