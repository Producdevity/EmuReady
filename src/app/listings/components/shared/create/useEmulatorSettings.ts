'use client'

import { useEffect, useEffectEvent, useRef } from 'react'
import { useWatch } from 'react-hook-form'
import { useEmulatorCustomFields } from '@/app/listings/hooks/useEmulatorCustomFields'
import { useLastEmulatorSettings } from '@/features/reports/last-settings/client/useLastEmulatorSettings'
import toast from '@/lib/toast'
import { type CustomFieldDefinitionWithOptions } from '@/utils/custom-field-validation'
import { getCustomFieldFormValues, hasAnswerPerField } from '@/utils/custom-fields'
import { formatCountLabel } from '@/utils/text'
import { type CustomFieldAnswers, type NewReportForm } from './report-create.types'
import { useConfigImport } from './useConfigImport'

interface Params {
  form: NewReportForm
  userId: string | undefined
  emulatorName: string
  onFieldsChange: (fields: CustomFieldDefinitionWithOptions[]) => void
}

/** Keeps one answer per setting of the chosen emulator in the form. */
export function useEmulatorSettings(params: Params) {
  const { form } = params
  const emulatorId = useWatch({ control: form.control, name: 'emulatorId' })
  const answers = useWatch({ control: form.control, name: 'customFieldValues' }) ?? undefined
  const customFields = useEmulatorCustomFields(emulatorId)
  const fields = customFields.fields

  function getAnswers() {
    return form.getValues('customFieldValues') ?? []
  }

  function fillIn(values: CustomFieldAnswers) {
    form.setValue('customFieldValues', values, {
      shouldDirty: true,
      shouldValidate: form.formState.isSubmitted,
    })
  }

  const configImport = useConfigImport({
    emulatorName: params.emulatorName,
    fields,
    getAnswers,
    setAnswers: fillIn,
  })

  const lastSettings = useLastEmulatorSettings({
    userId: params.userId,
    emulatorId,
    fields,
    enabled: customFields.isReady,
    values: answers,
    blocked: Boolean(form.formState.dirtyFields.customFieldValues) || configImport.hasImported,
  })

  const previousFieldIds = useRef('')
  const syncFields = useEffectEvent((nextFields: CustomFieldDefinitionWithOptions[]) => {
    params.onFieldsChange(nextFields)
    const fieldIds = nextFields.map((field) => field.id).join('|')
    if (previousFieldIds.current === fieldIds) return
    previousFieldIds.current = fieldIds
    form.reset(form.getValues())
    form.setValue('customFieldValues', getCustomFieldFormValues(nextFields, getAnswers()))
  })
  useEffect(() => {
    syncFields(fields)
  }, [fields])

  function fillInLastSettings() {
    const isDirty = form.getFieldState('customFieldValues').isDirty
    const values = lastSettings.apply(getAnswers(), isDirty)
    if (!values) return
    fillIn(values)
    toast.success(`${formatCountLabel('setting', lastSettings.reusable.length)} filled in`)
  }

  function clear() {
    configImport.reset()
    // Leftover registrations would leave gaps in the answers of an emulator with more settings.
    form.unregister('customFieldValues')
    form.setValue('customFieldValues', [])
  }

  return {
    fields: hasAnswerPerField(fields, answers) ? fields : [],
    isLoading: customFields.isLoading,
    configImport,
    fillInLastSettings: lastSettings.available ? fillInLastSettings : undefined,
    remember: lastSettings.remember,
    clear,
  }
}
