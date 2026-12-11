import {
  findDriverFile,
  getDriverLabel,
} from '@/features/custom-fields/driver/shared/driver-version'

const SYSTEM_DRIVER_ANSWER = 'Default System Driver'
const SYSTEM_DRIVER_NAME = 'System'

/** Drivers that GameNative's component list names differently from their file. */
const RENAMED_DRIVERS = [
  {
    file: 'turnip_mrpurple_T26-toasted.adpkg.zip',
    name: 'Turnip Adreno Driver T26 (@Mr_Purple_666)',
  },
  {
    file: 'turnip_mrpurple_T30-toasted.adpkg.zip',
    name: 'Turnip Adreno Driver T30 (@Mr_Purple_666)',
  },
  { file: 'Turnio_v26.2.0_R4.zip', name: 'Turnip v26.2.0 R4' },
]

function removeExtension(file: string): string {
  return file.replace(/(\.adpkg)?(\.zip)?$/i, '')
}

/** Returns undefined for answers that do not name a driver GameNative could look up. */
export function toGameNativeDriver(answer: string): string | undefined {
  if (answer === SYSTEM_DRIVER_ANSWER) return SYSTEM_DRIVER_NAME

  const file = findDriverFile(answer)
  if (file) {
    const name = removeExtension(file)
    return RENAMED_DRIVERS.find((driver) => removeExtension(driver.file) === name)?.name ?? name
  }

  const label = getDriverLabel(answer).trim()
  return /\d/.test(label) && !/[[\],;=]/.test(label) ? label : undefined
}

export function fromGameNativeDriver(name: string): string {
  if (name === SYSTEM_DRIVER_NAME) return SYSTEM_DRIVER_ANSWER
  return RENAMED_DRIVERS.find((driver) => driver.name === name)?.file ?? name
}
