import { importAzaharConfig } from './azahar/importer'
import { importEdenConfig } from './eden/importer'
import { type EmulatorConfigType } from './formats'
import { importGameNativeConfig } from './gamenative/importer'
import { type EmulatorConfigImportResult, type ImportField } from './import-fields'

type ConfigImporter = (raw: string, fields: readonly ImportField[]) => EmulatorConfigImportResult

const IMPORTERS: Record<EmulatorConfigType, ConfigImporter> = {
  azahar: importAzaharConfig,
  eden: importEdenConfig,
  gamenative: importGameNativeConfig,
}

export function importEmulatorConfig(
  type: EmulatorConfigType,
  raw: string,
  fields: readonly ImportField[],
): EmulatorConfigImportResult {
  return IMPORTERS[type](raw, fields)
}
