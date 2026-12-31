'use client'

import { type ChangeEvent, useEffect, useRef, useState } from 'react'
import {
  getAnswerName,
  type ReportError,
} from '@/app/listings/components/shared/form/report-errors'
import { DRIVER_VERSION_FIELD_NAME } from '@/constants/customFields'
import { useListedDriverValue } from '@/features/custom-fields/driver/client/hooks/useListedDriverValue'
import { EMULATOR_CONFIG_FORMATS, findEmulatorConfigType } from '@/shared/emulator-config/formats'
import { type EmulatorConfigImportResult } from '@/shared/emulator-config/import-fields'
import { type CustomFieldDefinitionWithOptions } from '@/utils/custom-field-validation'
import { getCustomFieldFormValues, isCustomFieldValueEmpty } from '@/utils/custom-fields'
import { type CustomFieldAnswers } from './report-create.types'
import { useEmulatorConfigImporter } from './useEmulatorConfigImporter'

interface MissingSetting extends Pick<ReportError, 'name'> {
  label: string
}

export interface ImportSummary {
  source: string
  filled: number
  missing: MissingSetting[]
  warnings: string[]
}

interface Params {
  emulatorName: string
  fields: CustomFieldDefinitionWithOptions[]
  getAnswers: () => CustomFieldAnswers
  setAnswers: (answers: CustomFieldAnswers) => void
}

export function useConfigImport(params: Params) {
  const [summary, setSummary] = useState<ImportSummary | null>(null)
  const [hasImported, setHasImported] = useState(false)
  const latestImport = useRef(0)
  const latestFields = useRef(params.fields)
  const getListedDriverValue = useListedDriverValue()
  const configType = findEmulatorConfigType(params.emulatorName)
  const importer = useEmulatorConfigImporter({ configType, fields: params.fields })

  useEffect(() => {
    latestFields.current = params.fields
  }, [params.fields])

  async function applyImport(
    result: EmulatorConfigImportResult,
    importId: number,
    source: string,
  ): Promise<CustomFieldAnswers | null> {
    const driverFieldId = params.fields.find(
      (field) => field.name === DRIVER_VERSION_FIELD_NAME,
    )?.id
    const importedValues = await Promise.all(
      result.values.map(async (entry) => ({
        customFieldDefinitionId: entry.id,
        value:
          entry.id === driverFieldId && typeof entry.value === 'string'
            ? await getListedDriverValue(entry.value)
            : entry.value,
      })),
    )
    if (importId !== latestImport.current) return null

    const fields = latestFields.current
    const nextValues = getCustomFieldFormValues(fields, [...params.getAnswers(), ...importedValues])
    params.setAnswers(nextValues)

    setHasImported(true)
    setSummary({
      source,
      filled: importedValues.length,
      missing: fields.flatMap((field, index) =>
        field.isRequired && isCustomFieldValueEmpty(nextValues[index].value)
          ? [{ name: getAnswerName(index), label: field.label }]
          : [],
      ),
      warnings: result.warnings,
    })
    return importedValues
  }

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    const file = input.files?.[0]
    if (!file) return

    const importId = ++latestImport.current
    await importer.importFile(file, async (result) => {
      await applyImport(result, importId, file.name)
    })
    input.value = ''
  }

  async function importLink(encoded: string, onImported: (answers: CustomFieldAnswers) => void) {
    const importId = ++latestImport.current
    await importer.importLink(encoded, async (result) => {
      const importedValues = await applyImport(result, importId, 'the link')
      if (importedValues) onImported(importedValues)
    })
  }

  function reset() {
    latestImport.current += 1
    setSummary(null)
    setHasImported(false)
    importer.clearError()
  }

  return {
    fileExtension:
      configType && params.fields.length > 0
        ? `.${EMULATOR_CONFIG_FORMATS[configType].extension}`
        : null,
    isImporting: importer.isImporting,
    error: importer.error,
    hasImported,
    summary,
    closeSummary: () => setSummary(null),
    upload,
    importLink,
    reset,
  }
}

export type ConfigImport = ReturnType<typeof useConfigImport>
