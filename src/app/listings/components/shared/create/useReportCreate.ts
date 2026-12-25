'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useRef } from 'react'
import { useForm } from 'react-hook-form'
import { reportFormResolver } from '@/app/listings/components/shared/reportFormResolver'
import { useReportTarget } from '@/app/listings/hooks/useReportTarget'
import { REPORT_KINDS, reportHref } from '@/data/report-kinds'
import { useSubmitWithHumanVerification } from '@/features/human-verification/client'
import {
  handheldReportFormSchema,
  type NewHandheldReport,
  type NewPcReport,
  pcReportFormSchema,
  type ReportFormValues,
} from '@/features/reports/create/shared/report-create-form.schemas'
import { useReportFormAnalytics } from '@/hooks/useReportFormAnalytics'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { type ListingType } from '@/schemas/common'
import { type CustomFieldDefinitionWithOptions } from '@/utils/custom-field-validation'
import getErrorMessage from '@/utils/getErrorMessage'
import { DEFAULT_PC_HARDWARE } from './pc-hardware'
import { useEmulatorSettings } from './useEmulatorSettings'

interface Params {
  reportType: ListingType
  userId: string
}

export function useReportCreate(params: Params) {
  const { reportType } = params
  const { label } = REPORT_KINDS[reportType]
  const router = useRouter()
  const searchParams = useSearchParams()
  const utils = api.useUtils()
  const submitWithHumanVerification = useSubmitWithHumanVerification()
  const analytics = useReportFormAnalytics(reportType)
  const createHandheld = api.listings.create.useMutation()
  const createPc = api.pcListings.create.useMutation()

  const settingFields = useRef<CustomFieldDefinitionWithOptions[]>([])
  const form = useForm<ReportFormValues, unknown, NewHandheldReport | NewPcReport>({
    resolver: (values, context, options) => {
      const schema =
        reportType === 'handheld'
          ? handheldReportFormSchema(settingFields.current)
          : pcReportFormSchema(settingFields.current)
      return reportFormResolver<ReportFormValues, unknown, NewHandheldReport | NewPcReport>(schema)(
        values,
        context,
        options,
      )
    },
    shouldFocusError: false,
    defaultValues: {
      ...DEFAULT_PC_HARDWARE,
      gameId: '',
      deviceId: '',
      emulatorId: '',
      performanceId: undefined,
      notes: '',
      customFieldValues: [],
    },
  })

  const target = useReportTarget({
    gameIdFromUrl: searchParams.get('gameId'),
    onGameChange: (gameId) =>
      form.setValue('gameId', gameId, { shouldValidate: form.formState.isSubmitted }),
    onEmulatorChange: (emulatorId) => {
      form.setValue('emulatorId', emulatorId, { shouldValidate: form.formState.isSubmitted })
      settings.clear()
    },
  })

  const settings = useEmulatorSettings({
    form,
    userId: params.userId,
    emulatorName: target.emulator?.name ?? '',
    onFieldsChange: (fields) => {
      settingFields.current = fields
    },
  })

  async function submit(data: NewHandheldReport | NewPcReport) {
    analytics.trackSubmit()
    try {
      const report = await submitWithHumanVerification(async (humanVerificationToken) =>
        'deviceId' in data
          ? createHandheld.mutateAsync({ ...data, humanVerificationToken })
          : createPc.mutateAsync({ ...data, humanVerificationToken }),
      )
      settings.remember(report.authorId, report.emulatorId, data.customFieldValues)
      analytics.trackCreate()

      await Promise.all([
        (reportType === 'handheld' ? utils.listings : utils.pcListings).get.invalidate(),
        utils.games.byId.invalidate({ id: data.gameId }),
        utils.reportHistory.invalidate(),
      ])
      toast.success(`${label} submitted for review.`)
      router.push(reportHref(reportType, report.id))
    } catch (error) {
      analytics.trackServerError()
      toast.error(`Could not create the ${label}: ${getErrorMessage(error)}`)
    }
  }

  return {
    form,
    target,
    settings,
    onFocus: analytics.handleFormFocus,
    onSubmit: form.handleSubmit(submit, analytics.trackValidationError),
  }
}
