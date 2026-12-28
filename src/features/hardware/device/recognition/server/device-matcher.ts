import { comparableName } from '@/features/hardware/device/recognition/shared/comparable-name'
import { DEVICE_CORRECTIONS } from './device-corrections'
import { type GoogleDeviceName, googleDeviceNames } from './google-devices'
import type { RecognizeDeviceInput } from '@/features/hardware/device/recognition/shared/device-recognition.schemas'

export interface CatalogDevice {
  id: string
  brandName: string
  modelName: string
}

export interface DeviceMatch {
  isCertain: boolean
  ids: string[]
}

const MAX_SUGGESTIONS = 8

/** Brands in Google's list that our device list has under the brand on the left. */
const BRANDS_IN_GOOGLE_LIST: Record<string, string[]> = {
  redmagic: ['nubia', 'zte'],
  vivo: ['iqoo'],
  xiaomi: ['poco', 'redmi'],
}

function withoutVersion(name: string): string {
  return name.replaceAll(/\([^)]*\)/g, '')
}

/** Without what only one of the two lists adds: "(SD)", "5G", "series". */
function withoutAdditions(name: string): string {
  return withoutVersion(name).replaceAll(/\b[45]g\b|\bseries\b/gi, '')
}

function networkOf(name: string): string | null {
  return /\b[45]g\b/i.exec(name)?.[0].toLowerCase() ?? null
}

function isSameBrand(catalogBrand: string, googleBrand: string): boolean {
  const brand = comparableName(catalogBrand)
  const other = comparableName(googleBrand)
  return brand === other || (BRANDS_IN_GOOGLE_LIST[brand]?.includes(other) ?? false)
}

function hasName(
  device: CatalogDevice,
  { brand, name }: GoogleDeviceName,
  simplify: (name: string) => string,
): boolean {
  const reported = comparableName(simplify(name))
  const model = comparableName(simplify(device.modelName))
  if (reported === '' || model === '') return false
  if (reported === comparableName(device.brandName) + model) return true
  return isSameBrand(device.brandName, brand) && reported === model
}

function isSameName(device: CatalogDevice, name: GoogleDeviceName): boolean {
  return hasName(device, name, (text) => text)
}

function isSimilarName(device: CatalogDevice, name: GoogleDeviceName): boolean {
  const network = networkOf(device.modelName)
  const otherNetwork = networkOf(name.name)
  if (network && otherNetwork && network !== otherNetwork) return false
  return hasName(device, name, withoutAdditions)
}

function correctedDevices(reported: string[]): string[] | null {
  const names = new Set(reported.map(comparableName))
  const correction = DEVICE_CORRECTIONS.find((entry) =>
    entry.reported.some((name) => names.has(comparableName(name))),
  )
  return correction?.devices.map(comparableName) ?? null
}

function fullName({ brandName, modelName }: CatalogDevice): string {
  return comparableName(brandName + modelName)
}

/** Adds "Galaxy S24+ (SD)" to "Galaxy S24+", because the name alone does not tell them apart. */
function withOtherVersions(devices: CatalogDevice[], catalog: CatalogDevice[]): CatalogDevice[] {
  const names = new Set(devices.map(fullName))
  return catalog.filter(
    (device) =>
      names.has(fullName(device)) ||
      names.has(fullName({ ...device, modelName: withoutVersion(device.modelName) })),
  )
}

function devicesStartingWith(names: string[], catalog: CatalogDevice[]): CatalogDevice[] {
  const beginnings = names.map(comparableName)
  return catalog.filter((device) => {
    const brandLength = comparableName(device.brandName).length
    return beginnings.some(
      (beginning) => beginning.length > brandLength && fullName(device).startsWith(beginning),
    )
  })
}

function matchOf(devices: CatalogDevice[], isCertain: boolean): DeviceMatch {
  return { isCertain: isCertain && devices.length === 1, ids: devices.map((device) => device.id) }
}

/** Finds the devices of our list that a device can be, by the manufacturer and model it reports. */
export function matchDevice(
  { manufacturer, model }: RecognizeDeviceInput,
  catalog: CatalogDevice[],
): DeviceMatch {
  const googleNames = googleDeviceNames(model)
  const names = [{ brand: manufacturer, name: model }, ...googleNames]

  const corrected = correctedDevices([model, ...googleNames.map(({ name }) => name)])
  if (corrected) {
    const devices = catalog.filter((device) => corrected.includes(fullName(device)))
    if (devices.length > 0) return matchOf(devices, corrected.length === 1)
  }

  const same = catalog.filter((device) => names.some((name) => isSameName(device, name)))
  if (same.length > 0) return matchOf(withOtherVersions(same, catalog), true)

  const similar = catalog.filter((device) => names.some((name) => isSimilarName(device, name)))
  if (similar.length > 0 || googleNames.length > 0) return matchOf(similar, false)

  const longerNames = devicesStartingWith([model, manufacturer + model], catalog)
  return matchOf(longerNames.length > MAX_SUGGESTIONS ? [] : longerNames, false)
}
