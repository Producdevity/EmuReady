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

  async function importFile(
    file: File,
    onResult: (result: EmulatorConfigImportResult) => void | Promise<void>,
  ): Promise<void> {
    setActiveImports((count) => count + 1)
    setError(null)
    try {
      if (!options.configType) {
        throw new Error('Choose an emulator first.')
      }

      const { emulatorName, extension } = EMULATOR_CONFIG_FORMATS[options.configType]
      if (!file.name.toLowerCase().endsWith(`.${extension}`)) {
        throw new Error(`Choose a .${extension} file of ${emulatorName}.`)
      }

      await onResult(importEmulatorConfig(options.configType, await file.text(), options.fields))
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : 'The file could not be read.')
    } finally {
      setActiveImports((count) => count - 1)
    }
  }

  function clearError() {
    setError(null)
  }

  return { importFile, clearError, isImporting: activeImports > 0, error }
}
