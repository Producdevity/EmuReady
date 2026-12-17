'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useEffectEvent, useRef } from 'react'
import { useEmulatorCustomFields } from '@/app/listings/hooks/useEmulatorCustomFields'
import { useReportTarget } from '@/app/listings/hooks/useReportTarget'
import { useSubmitWithHumanVerification } from '@/features/human-verification/client'
import { useLastEmulatorSettings } from '@/features/reports/last-settings/client/useLastEmulatorSettings'
import { useReportFormAnalytics } from '@/hooks/useReportFormAnalytics'
import { type ReportType } from '@/lib/analytics'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { type CustomFieldDefinitionWithOptions } from '@/utils/custom-field-validation'
import { getCustomFieldFormValues } from '@/utils/custom-fields'
import getErrorMessage from '@/utils/getErrorMessage'
import { REPORT_CREATE_COPY } from './report-create.copy'
import { type CustomFieldAnswers } from './report-create.types'
import { useConfigImport } from './useConfigImport'

/** Writes the hook needs to make in the form of one report kind. */
interface FormAccess {
  setTargetField: (name: 'gameId' | 'emulatorId', value: string) => void
  getAnswers: () => CustomFieldAnswers
  setAnswers: (answers: CustomFieldAnswers, byReporter: boolean) => void
  clearAnswers: () => void
  keepCurrentValues: () => void
  areAnswersDirty: () => boolean
}

interface Params {
  reportType: ReportType
  emulatorId: string
  answers: CustomFieldAnswers | undefined
  answersDirty: boolean
  form: FormAccess
  onFieldsChange: (fields: CustomFieldDefinitionWithOptions[]) => void
}

interface CreatedReport {
  id: string
  authorId: string | null
  emulatorId: string
}

/** The game, emulator, settings and submission shared by both kinds of new report. */
export function useReportCreate(params: Params) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const utils = api.useUtils()
  const currentUserQuery = api.users.me.useQuery()
  const submitWithHumanVerification = useSubmitWithHumanVerification()
  const analytics = useReportFormAnalytics(params.reportType)
  const customFields = useEmulatorCustomFields(params.emulatorId)
  const fields = customFields.fields
  const copy = REPORT_CREATE_COPY[params.reportType]

  const target = useReportTarget({
    gameIdFromUrl: searchParams.get('gameId'),
    onGameChange: (gameId) => params.form.setTargetField('gameId', gameId),
    onEmulatorChange: (emulatorId) => {
      configImport.reset()
      params.form.setTargetField('emulatorId', emulatorId)
      params.form.clearAnswers()
    },
  })

  const configImport = useConfigImport({
    emulatorName: target.emulator?.name ?? '',
    fields,
    getAnswers: params.form.getAnswers,
    setAnswers: (answers) => params.form.setAnswers(answers, true),
  })

  const lastSettings = useLastEmulatorSettings({
    userId: currentUserQuery.data?.id,
    emulatorId: params.emulatorId,
    fields,
    enabled: customFields.isReady,
    values: params.answers,
    blocked: params.answersDirty || configImport.summary !== null,
  })

  const previousFieldIdsKey = useRef('')
  const syncFields = useEffectEvent((nextFields: CustomFieldDefinitionWithOptions[]) => {
    params.onFieldsChange(nextFields)
    const fieldIdsKey = nextFields.map((field) => field.id).join('|')
    if (previousFieldIdsKey.current === fieldIdsKey) return
    previousFieldIdsKey.current = fieldIdsKey
    params.form.keepCurrentValues()
    params.form.setAnswers(getCustomFieldFormValues(nextFields, params.form.getAnswers()), false)
  })

  useEffect(() => {
    syncFields(fields)
  }, [fields])

  function applyLastSettings() {
    const values = lastSettings.apply(params.form.getAnswers(), params.form.areAnswersDirty())
    if (values) params.form.setAnswers(values, true)
  }

  async function submit<TReport extends CreatedReport>(
    data: { gameId: string; customFieldValues?: CustomFieldAnswers },
    create: (humanVerificationToken: string | undefined) => Promise<TReport>,
  ) {
    if (!currentUserQuery.data?.id) {
      analytics.trackSignedOut()
      toast.error('You must be signed in to create a Compatibility Report.')
      return
    }

    analytics.trackSubmit()
    try {
      const report = await submitWithHumanVerification(create)
      lastSettings.remember(report.authorId, report.emulatorId, data.customFieldValues)
      analytics.trackCreate()

      await Promise.all([
        params.reportType === 'pc'
          ? utils.pcListings.get.invalidate()
          : utils.listings.get.invalidate(),
        utils.games.byId.invalidate({ id: data.gameId }),
      ])
      toast.success(`${copy.label} submitted for review.`)
      router.push(copy.reportHref(report.id))
    } catch (error) {
      analytics.trackServerError()
      toast.error(`Could not create the ${copy.label}: ${getErrorMessage(error)}`)
    }
  }

  return {
    reportType: params.reportType,
    currentUser: { isLoading: currentUserQuery.isLoading, id: currentUserQuery.data?.id },
    analytics,
    target,
    customFields,
    configImport,
    lastSettings: { available: lastSettings.available, apply: applyLastSettings },
    hasEmulator: params.emulatorId !== '',
    submit,
  }
}

export type ReportCreate = ReturnType<typeof useReportCreate>
