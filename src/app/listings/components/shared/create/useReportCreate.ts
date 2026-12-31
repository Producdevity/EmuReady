'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useRef, useState, useTransition } from 'react'
import { useForm } from 'react-hook-form'
import { type PcParts } from '@/app/listings/components/shared/fields/PcHardwareFields'
import { reportFormResolver } from '@/app/listings/components/shared/reportFormResolver'
import { supportsSystem, useReportTarget } from '@/app/listings/hooks/useReportTarget'
import { REPORT_KINDS, reportHref } from '@/data/report-kinds'
import { type DeviceChoice } from '@/features/hardware/device/client/hooks/useDeviceOptions'
import { useSubmitWithHumanVerification } from '@/features/human-verification/client'
import {
  handheldReportFormSchema,
  type NewHandheldReport,
  type NewPcReport,
  pcReportFormSchema,
  type ReportFormValues,
} from '@/features/reports/create/shared/report-create-form.schemas'
import { useRefreshReportLists } from '@/hooks/useRefreshReportLists'
import { useReportFormAnalytics } from '@/hooks/useReportFormAnalytics'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { type ListingType } from '@/schemas/common'
import { type CustomFieldDefinitionWithOptions } from '@/utils/custom-field-validation'
import getErrorMessage from '@/utils/getErrorMessage'
import { type PcHardware } from './pc-hardware'
import { type ReportDraft } from './report-draft.schemas'
import { getValidId, type LinkId } from './report-link'
import { getStart } from './report-start'
import { useDraftSaving } from './useDraftSaving'
import { useEmulatorSettings } from './useEmulatorSettings'
import { type LastReports } from './useLastReports'
import { type ReportLink } from './useReportLink'

interface Params {
  reportType: ListingType
  userId: string
  draft: ReportDraft | null
  lastReports: LastReports
  link: ReportLink
  /** Runs together with leaving the page, which can show this form again later. */
  onCreated: () => void
}

export function useReportCreate(params: Params) {
  const { reportType, draft, lastReports, link } = params
  const { label } = REPORT_KINDS[reportType]
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isLeaving, startLeaving] = useTransition()
  const refreshLists = useRefreshReportLists()
  const submitWithHumanVerification = useSubmitWithHumanVerification()
  const analytics = useReportFormAnalytics(reportType)
  const createHandheld = api.listings.create.useMutation()
  const createPc = api.pcListings.create.useMutation()
  const lastReport = lastReports[reportType]
  const start = draft ?? getStart(lastReports, link)
  const [device, setDevice] = useState(start.device)
  const [pcParts, setPcParts] = useState(start.pcParts)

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
    defaultValues: start.values,
  })

  /** A part that the link names but could not fill in stays empty, so that the user notices it. */
  function canFillIn(part: LinkId): boolean {
    return draft !== null || !link.failed.includes(part)
  }

  const takesGameFromUrl = !draft && canFillIn('gameId')
  const gameIdFromUrl = takesGameFromUrl ? getValidId(searchParams, 'gameId') : null
  const target = useReportTarget({
    gameIdFromUrl,
    initial: draft ?? { game: null, emulator: link.emulator },
    getEmulatorFor: (game) => {
      if (!canFillIn('emulatorId') || !lastReport) return null
      return supportsSystem(lastReport.emulator, game.system.id) ? lastReport.emulator : null
    },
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
    reportType,
    lastReports,
    isDraft: draft !== null,
    linkConfig: draft ? null : link.config,
    linkEmulatorId: link.emulator?.id,
    onFieldsChange: (fields) => {
      settingFields.current = fields
    },
  })

  function chooseDevice(next: DeviceChoice | null) {
    setDevice(next)
    form.setValue('deviceId', next?.id ?? '', { shouldValidate: form.formState.isSubmitted })
  }

  function choosePc(hardware: PcHardware, parts: PcParts) {
    const options = { shouldValidate: form.formState.isSubmitted }
    form.setValue('cpuId', hardware.cpuId, options)
    form.setValue('gpuId', hardware.gpuId, options)
    form.setValue('memorySize', hardware.memorySize, options)
    form.setValue('os', hardware.os, options)
    form.setValue('osVersion', hardware.osVersion, options)
    setPcParts(parts)
  }

  const draftSaving = useDraftSaving({
    form,
    reportType,
    userId: params.userId,
    openedDraft: draft,
    choices: { game: target.game, emulator: target.emulator, device, pcParts },
    hasChangedSettings: settings.isChanged,
  })

  async function submit(data: NewHandheldReport | NewPcReport) {
    analytics.trackSubmit()
    try {
      const report = await submitWithHumanVerification(async (humanVerificationToken) =>
        'deviceId' in data
          ? createHandheld.mutateAsync({ ...data, humanVerificationToken })
          : createPc.mutateAsync({ ...data, humanVerificationToken }),
      )
      draftSaving.finish()
      settings.remember(report.authorId, report.emulatorId, data.customFieldValues)
      analytics.trackCreate()

      void refreshLists()
      startLeaving(() => {
        router.push(`${reportHref(reportType, report.id)}/added`)
        params.onCreated()
      })
    } catch (error) {
      analytics.trackServerError()
      toast.error(`Could not create the ${label}: ${getErrorMessage(error)}`)
    }
  }

  return {
    form,
    target,
    settings,
    lastReport,
    canFillIn,
    device,
    chooseDevice,
    pcParts,
    setPcParts,
    choosePc,
    draftSaving,
    isSubmitting: form.formState.isSubmitting || isLeaving,
    onFocus: analytics.handleFormFocus,
    onSubmit: form.handleSubmit(submit, analytics.trackValidationError),
  }
}
