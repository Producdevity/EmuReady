import googleDevices from './google-devices.json'

export interface GoogleDeviceName {
  brand: string
  name: string
}

type NamesByModel = Map<string, GoogleDeviceName[]>

let namesByModel: NamesByModel | null = null

function indexByModel(): NamesByModel {
  const index: NamesByModel = new Map()
  for (const [brand, devices] of Object.entries<Record<string, string[]>>(googleDevices)) {
    for (const [name, models] of Object.entries(devices)) {
      for (const model of models) {
        const names = index.get(model)
        if (names) names.push({ brand, name })
        else index.set(model, [{ brand, name }])
      }
    }
  }
  return index
}

/** The names under which Google lists a model code. One code can stand for several devices. */
export function googleDeviceNames(model: string): GoogleDeviceName[] {
  namesByModel ??= indexByModel()
  return namesByModel.get(model) ?? []
}
