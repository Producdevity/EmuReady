'use client'

import { useState } from 'react'
import { importEmulatorConfig } from '@/shared/emulator-config'
import { EMULATOR_CONFIG_FORMATS, type EmulatorConfigType } from '@/shared/emulator-config/formats'
import {
  type EmulatorConfigImportResult,
  type ImportField,
} from '@/shared/emulator-config/import-fields'

interface Options {
  configType: EmulatorConfigType | null
  fields: readonly ImportField[]
}

export function useEmulatorConfigImporter(options: Options) {
  const [activeImports, setActiveImports] = useState(0)
  const [error, setError] = useState<string | null>(null)

  /** Reads the file and stays in the importing state until `onResult` is done. */
  async function importFile(
    file: File,
    onResult: (result: EmulatorConfigImportResult) => void | Promise<void>,
  ): Promise<void> {
    if (!options.configType) {
      throw new Error('Select an emulator before importing a configuration file.')
    }

    const { emulatorName, extension } = EMULATOR_CONFIG_FORMATS[options.configType]
    if (!file.name.toLowerCase().endsWith(`.${extension}`)) {
      throw new Error(
        `Only ${emulatorName} .${extension} configuration files are supported right now.`,
      )
    }

    setActiveImports((count) => count + 1)
    setError(null)
    try {
      await onResult(importEmulatorConfig(options.configType, await file.text(), options.fields))
    } catch (importError) {
      setError(
        importError instanceof Error
          ? importError.message
          : 'Something went wrong while reading the configuration file.',
      )
      throw importError
    } finally {
      setActiveImports((count) => count - 1)
    }
  }

  return { importFile, isImporting: activeImports > 0, error }
}
