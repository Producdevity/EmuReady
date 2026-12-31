'use client'

import { type ChangeEvent, useRef, useState } from 'react'
import { useListedDriverValue } from '@/features/custom-fields/driver/client/hooks/useListedDriverValue'
import { EMULATOR_CONFIG_FORMATS, findEmulatorConfigType } from '@/shared/emulator-config/formats'
import { type CustomFieldDefinitionWithOptions } from '@/utils/custom-field-validation'
import getErrorMessage from '@/utils/getErrorMessage'
import {
  type ImportedSettings,
  type ImportSummary,
  readConfig,
  summarizeImport,
} from './config-import'
import { type CustomFieldAnswers } from './report-create.types'

interface Params {
  emulatorName: string
  fields: CustomFieldDefinitionWithOptions[]
  initialSummary: ImportSummary | null
  initialError: string | null
  getAnswers: () => CustomFieldAnswers
  setAnswers: (answers: CustomFieldAnswers) => void
}

export function useConfigImport(params: Params) {
  const [summary, setSummary] = useState(params.initialSummary)
  const [hasImported, setHasImported] = useState(params.initialSummary !== null)
  const [error, setError] = useState(params.initialError)
  const [activeImports, setActiveImports] = useState(0)
  const latestImport = useRef(0)
  const getListedDriverValue = useListedDriverValue()
  const configType = findEmulatorConfigType(params.emulatorName)

  async function readFile(file: File): Promise<ImportedSettings> {
    if (!configType) throw new Error('Choose an emulator first.')
    const { extension, emulatorName } = EMULATOR_CONFIG_FORMATS[configType]
    if (!file.name.toLowerCase().endsWith(`.${extension}`)) {
      throw new Error(`Choose a .${extension} file of ${emulatorName}.`)
    }
    return readConfig({
      type: configType,
      text: await file.text(),
      fields: params.fields,
      getListedDriverValue,
    })
  }

  function fillIn(imported: ImportedSettings, source: string) {
    const values = new Map(
      imported.answers.map((answer) => [answer.customFieldDefinitionId, answer.value]),
    )
    const answers = params
      .getAnswers()
      .map((answer) =>
        values.has(answer.customFieldDefinitionId)
          ? { ...answer, value: values.get(answer.customFieldDefinitionId) }
          : answer,
      )
    params.setAnswers(answers)
    setHasImported(true)
    setSummary(summarizeImport(source, imported, params.fields, answers))
  }

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    const file = input.files?.[0]
    if (!file) return

    const importId = ++latestImport.current
    setActiveImports((count) => count + 1)
    setError(null)
    try {
      const imported = await readFile(file)
      if (importId === latestImport.current) fillIn(imported, file.name)
    } catch (importError) {
      if (importId === latestImport.current) setError(getErrorMessage(importError))
    } finally {
      setActiveImports((count) => count - 1)
      input.value = ''
    }
  }

  function reset() {
    latestImport.current += 1
    setSummary(null)
    setHasImported(false)
    setError(null)
  }

  return {
    fileExtension:
      configType && params.fields.length > 0
        ? `.${EMULATOR_CONFIG_FORMATS[configType].extension}`
        : null,
    isImporting: activeImports > 0,
    error,
    hasImported,
    summary,
    closeSummary: () => setSummary(null),
    upload,
    reset,
  }
}

export type ConfigImport = ReturnType<typeof useConfigImport>
