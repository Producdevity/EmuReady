'use client'

import { useState } from 'react'
import { importEmulatorConfig } from '@/shared/emulator-config'
import { EMULATOR_CONFIG_FORMATS, type EmulatorConfigType } from '@/shared/emulator-config/formats'
import {
  type EmulatorConfigImportResult,
  type ImportField,
} from '@/shared/emulator-config/import-fields'
import { decodeLinkConfig } from './report-link'

interface Options {
  configType: EmulatorConfigType | null
  fields: readonly ImportField[]
}

type OnResult = (result: EmulatorConfigImportResult) => void | Promise<void>

export function useEmulatorConfigImporter(options: Options) {
  const [activeImports, setActiveImports] = useState(0)
  const [error, setError] = useState<string | null>(null)

  async function importText(
    readText: (configType: EmulatorConfigType) => string | Promise<string>,
    onResult: OnResult,
  ): Promise<void> {
    setActiveImports((count) => count + 1)
    setError(null)
    try {
      if (!options.configType) {
        throw new Error('Choose an emulator first.')
      }

      const text = await readText(options.configType)
      await onResult(importEmulatorConfig(options.configType, text, options.fields))
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : 'The file could not be read.')
    } finally {
      setActiveImports((count) => count - 1)
    }
  }

  function importFile(file: File, onResult: OnResult): Promise<void> {
    return importText((configType) => {
      const { emulatorName, extension } = EMULATOR_CONFIG_FORMATS[configType]
      if (!file.name.toLowerCase().endsWith(`.${extension}`)) {
        throw new Error(`Choose a .${extension} file of ${emulatorName}.`)
      }
      return file.text()
    }, onResult)
  }

  function importLink(encoded: string, onResult: OnResult): Promise<void> {
    return importText(() => decodeLinkConfig(encoded), onResult)
  }

  function clearError() {
    setError(null)
  }

  return { importFile, importLink, clearError, isImporting: activeImports > 0, error }
}
