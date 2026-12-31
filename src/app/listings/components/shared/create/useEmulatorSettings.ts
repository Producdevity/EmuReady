'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useWatch } from 'react-hook-form'
import { useEmulatorCustomFields } from '@/app/listings/hooks/useEmulatorCustomFields'
import { isDetailField } from '@/constants/customFields'
import { useLastEmulatorSettings } from '@/features/reports/last-settings/client/useLastEmulatorSettings'
import {
  createLastEmulatorSettings,
  getReusableEmulatorSettings,
} from '@/features/reports/last-settings/shared/settings'
import { type ListingType } from '@/schemas/common'
import { type CustomFieldDefinitionWithOptions } from '@/utils/custom-field-validation'
import { getCustomFieldFormValues, hasAnswerPerField } from '@/utils/custom-fields'
import { type CustomFieldAnswers, type NewReportForm } from './report-create.types'
import { useConfigImport } from './useConfigImport'
import { type LastReports } from './useLastReports'

interface Params {
  form: NewReportForm
  userId: string | undefined
  emulatorName: string
  reportType: ListingType
  lastReports: LastReports
  isDraft: boolean
  linkConfig: string | null
  linkEmulatorId: string | undefined
  onFieldsChange: (fields: CustomFieldDefinitionWithOptions[]) => void
}

interface Source {
  reportType: ListingType | null
  answers: CustomFieldAnswers
}

const DEFAULTS: Source = { reportType: null, answers: [] }

export function useEmulatorSettings(params: Params) {
  const { form, reportType, lastReports } = params
  const emulatorId = useWatch({ control: form.control, name: 'emulatorId' })
  const answers = useWatch({ control: form.control, name: 'customFieldValues' }) ?? undefined
  const customFields = useEmulatorCustomFields(emulatorId)
  const fields = customFields.fields
  const [source, setSource] = useState<Source>(
    params.isDraft ? DEFAULTS : { reportType, answers: [] },
  )

  const [linkAnswers, setLinkAnswers] = useState<CustomFieldAnswers>([])
  const pendingLinkConfig = useRef(params.linkConfig)

  function getReportAnswers(kind: ListingType | null): CustomFieldAnswers {
    const report = kind && lastReports[kind]
    return report?.emulator.id === emulatorId
      ? getReusableEmulatorSettings(createLastEmulatorSettings(report.answers), fields)
      : []
  }

  const sourceReport = source.reportType && lastReports[source.reportType]
  const sourceAnswers = getReportAnswers(source.reportType)
  const filledInFrom = sourceAnswers.length > 0 ? (sourceReport?.createdAt ?? null) : null
  const start = getCustomFieldFormValues(fields, [
    ...source.answers,
    ...sourceAnswers,
    ...linkAnswers,
  ])

  function getAnswers() {
    return form.getValues('customFieldValues') ?? []
  }

  function isChanged(current: CustomFieldAnswers) {
    return JSON.stringify(current) !== JSON.stringify(start)
  }

  function setAnswers(values: CustomFieldAnswers) {
    form.setValue('customFieldValues', values, { shouldValidate: form.formState.isSubmitted })
  }

  function startWith(next: Source) {
    setSource(next)
    setAnswers(
      getCustomFieldFormValues(fields, [...next.answers, ...getReportAnswers(next.reportType)]),
    )
  }

  const configImport = useConfigImport({
    emulatorName: params.emulatorName,
    fields,
    getAnswers,
    setAnswers,
  })

  const savedSettings = useLastEmulatorSettings({
    userId: params.userId,
    emulatorId,
    fields,
    enabled: customFields.isReady,
    values: answers,
    blocked: isChanged(answers ?? []) || configImport.hasImported,
  })
  const canFillInFromReport = getReportAnswers(reportType).length > 0

  const previousFieldIds = useRef('')
  const syncFields = useEffectEvent((nextFields: CustomFieldDefinitionWithOptions[]) => {
    params.onFieldsChange(nextFields)
    const fieldIds = nextFields.map((field) => field.id).join('|')
    if (previousFieldIds.current === fieldIds) return
    previousFieldIds.current = fieldIds
    form.reset(form.getValues())
    const current = getAnswers()
    form.setValue(
      'customFieldValues',
      current.length > 0 ? getCustomFieldFormValues(nextFields, current) : start,
    )
  })
  useEffect(() => {
    syncFields(fields)
  }, [fields])

  const importLinkConfig = useEffectEvent(() => {
    const config = pendingLinkConfig.current
    if (config === null || !customFields.isReady || emulatorId !== params.linkEmulatorId) return
    pendingLinkConfig.current = null
    void configImport.importLink(config, setLinkAnswers)
  })
  useEffect(() => {
    importLinkConfig()
  }, [customFields.isReady, emulatorId])

  function fillInLast() {
    if (canFillInFromReport) {
      startWith({ reportType, answers: getDetailAnswers() })
      return
    }
    const values = savedSettings.apply(getAnswers(), false)
    if (values) startWith({ reportType: null, answers: values })
  }

  function fillInDefaults() {
    startWith({ reportType: null, answers: getDetailAnswers() })
  }

  function getDetailAnswers(): CustomFieldAnswers {
    const detailIds = new Set(
      fields.filter((field) => isDetailField(field.name)).map((field) => field.id),
    )
    return getAnswers().filter((answer) => detailIds.has(answer.customFieldDefinitionId))
  }

  function clear() {
    configImport.reset()
    setSource({ reportType, answers: [] })
    setLinkAnswers([])
    // Leftover registrations would leave gaps in the answers of an emulator with more settings.
    form.unregister('customFieldValues')
    form.setValue('customFieldValues', [])
  }

  const isUntouched = !isChanged(answers ?? []) && !configImport.hasImported
  const canUseLast =
    isUntouched && !filledInFrom && (canFillInFromReport || savedSettings.available)

  return {
    fields: hasAnswerPerField(fields, answers) ? fields : [],
    isLoading: customFields.isLoading,
    configImport,
    filledInFrom,
    isChanged,
    hasLinkSettings: linkAnswers.length > 0,
    fillInLast: canUseLast ? fillInLast : undefined,
    fillInDefaults: isUntouched && filledInFrom ? fillInDefaults : undefined,
    remember: savedSettings.remember,
    clear,
  }
}
