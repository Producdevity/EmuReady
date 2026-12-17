'use client'

import { type ChangeEvent, useEffect, useRef, useState } from 'react'
import { DRIVER_VERSION_FIELD_NAME } from '@/constants/customFields'
import { useListedDriverValue } from '@/features/custom-fields/driver/client/hooks/useListedDriverValue'
import toast from '@/lib/toast'
import {
  EMULATOR_CONFIG_FORMATS,
  type EmulatorConfigType,
  findEmulatorConfigType,
} from '@/shared/emulator-config/formats'
import { type EmulatorConfigImportResult } from '@/shared/emulator-config/import-fields'
import { type CustomFieldDefinitionWithOptions } from '@/utils/custom-field-validation'
import { getCustomFieldFormValues, isCustomFieldValueEmpty } from '@/utils/custom-fields'
import { formatCountLabel } from '@/utils/text'
import { type CustomFieldAnswers } from './report-create.types'
import { useEmulatorConfigImporter } from './useEmulatorConfigImporter'

const HIGHLIGHT_DURATION_MS = 1800

interface Feedback {
  configType: EmulatorConfigType | null
  highlightedFieldIds: string[]
  summary: { filled: number; missing: string[] } | null
}

const EMPTY_FEEDBACK: Feedback = { configType: null, highlightedFieldIds: [], summary: null }

interface Params {
  emulatorName: string
  fields: CustomFieldDefinitionWithOptions[]
  getAnswers: () => CustomFieldAnswers
  setAnswers: (answers: CustomFieldAnswers) => void
}

/** Fills emulator settings from a configuration file the reporter uploads. */
export function useConfigImport(params: Params) {
  const [feedback, setFeedback] = useState<Feedback>(EMPTY_FEEDBACK)
  const latestImport = useRef(0)
  const highlightTimeout = useRef<number | null>(null)
  const getListedDriverValue = useListedDriverValue()
  const configType = findEmulatorConfigType(params.emulatorName)
  const importer = useEmulatorConfigImporter({ configType, fields: params.fields })
  const isCurrent = feedback.configType === configType

  useEffect(
    () => () => {
      if (highlightTimeout.current) window.clearTimeout(highlightTimeout.current)
    },
    [],
  )

  async function applyImport(result: EmulatorConfigImportResult, importId: number) {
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
    // Another import or emulator replaced this one while the driver was looked up.
    if (importId !== latestImport.current) return

    const currentValues = params.getAnswers()
    const nextValues = getCustomFieldFormValues(params.fields, [
      ...currentValues,
      ...importedValues,
    ])
    params.setAnswers(nextValues)

    const filled = importedValues.filter(
      (entry) =>
        currentValues.find(
          (answer) => answer.customFieldDefinitionId === entry.customFieldDefinitionId,
        )?.value !== entry.value,
    ).length
    const missing = params.fields
      .filter(
        (field, index) => field.isRequired && isCustomFieldValueEmpty(nextValues[index].value),
      )
      .map((field) => field.label)

    setFeedback({
      configType,
      highlightedFieldIds: result.values.map((entry) => entry.id),
      summary: { filled, missing },
    })
    if (highlightTimeout.current) window.clearTimeout(highlightTimeout.current)
    highlightTimeout.current = window.setTimeout(() => {
      setFeedback((current) =>
        current.configType === configType ? { ...current, highlightedFieldIds: [] } : current,
      )
    }, HIGHLIGHT_DURATION_MS)

    toast.success(
      `Imported configuration. ${
        filled > 0
          ? `Filled ${formatCountLabel('field', filled)}.`
          : 'No matching fields were filled.'
      }`,
    )
    if (missing.length > 0) toast.info(`Review manually: ${missing.join(', ')}`)
    result.warnings.forEach((warning) => toast.warning(warning))
  }

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    const file = input.files?.[0]
    if (!file) return

    const importId = ++latestImport.current
    try {
      await importer.importFile(file, (result) => applyImport(result, importId))
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Unable to import the configuration file. Please try again.',
      )
    } finally {
      input.value = ''
    }
  }

  function reset() {
    latestImport.current += 1
    setFeedback(EMPTY_FEEDBACK)
  }

  return {
    emulatorName: params.emulatorName,
    fileExtension:
      configType && params.fields.length > 0
        ? `.${EMULATOR_CONFIG_FORMATS[configType].extension}`
        : null,
    isImporting: importer.isImporting,
    error: importer.error,
    summary: isCurrent ? feedback.summary : null,
    highlightedFieldIds: isCurrent ? feedback.highlightedFieldIds : [],
    upload,
    reset,
  }
}

export type ConfigImport = ReturnType<typeof useConfigImport>
