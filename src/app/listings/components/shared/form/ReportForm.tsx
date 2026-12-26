'use client'

import { type FocusEventHandler, type ReactNode, type SubmitEventHandler } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { type RenderedCustomField } from '@/app/listings/components/shared/CustomFieldRenderer'
import { RatingField } from '@/app/listings/components/shared/fields/RatingField'
import { AsideLayout, LockableFieldset, Section } from '@/components/ui'
import { api } from '@/lib/api'
import { preventFieldEnterSubmit } from './preventFieldEnterSubmit'
import { getReportErrors } from './report-errors'
import { type ReportResultValues } from './report-form.types'
import { ReportAside, type ReportSummary } from './ReportAside'
import { ReportErrorSummary } from './ReportErrorSummary'
import { ReportNoteField } from './ReportNoteField'
import { ReportSettings } from './ReportSettings'
import { groupSettings } from './setting-groups'
import { showReportField } from './showReportField'

interface Props {
  title: string
  notice?: ReactNode
  /** What the report is about, above the rating. */
  subject: ReactNode
  summary: ReportSummary
  emulatorName: string | undefined
  settings: readonly RenderedCustomField[]
  settingsOrigin?: ReactNode
  settingsActions?: ReactNode
  settingsFallback?: ReactNode
  isLocked: boolean
  onSubmit: SubmitEventHandler<HTMLFormElement>
  onFocusCapture?: FocusEventHandler<HTMLFormElement>
  actions: ReactNode
}

/** Stands inside a `FormProvider` with the values of the report. */
export function ReportForm(props: Props) {
  const { settings } = props
  const { control, formState } = useFormContext<ReportResultValues>()
  const scales = api.performanceScales.get.useQuery().data
  const performanceId = useWatch({ control, name: 'performanceId' })
  const rating = scales?.find((scale) => scale.id === performanceId)

  const detailIndexes = settings.map((_, index) => index)
  const settingIndexes = groupSettings(settings).flatMap((group) =>
    group.settings.map((setting) => setting.index),
  )
  const errors = getReportErrors(formState.errors, [
    ...detailIndexes.filter((index) => !settingIndexes.includes(index)),
    ...settingIndexes,
  ])

  return (
    <form
      ref={preventFieldEnterSubmit}
      noValidate
      onSubmit={props.onSubmit}
      onFocusCapture={props.onFocusCapture}
      className="page-width pt-5 desk:pt-7 desk:pb-16"
    >
      <h1 className="text-title">{props.title}</h1>
      {props.notice && <div className="mt-1">{props.notice}</div>}
      <LockableFieldset isLocked={props.isLocked} className="mt-5 min-w-0">
        <AsideLayout
          isAsideAtBottom
          aside={
            <ReportAside summary={props.summary} rating={rating}>
              {props.actions}
            </ReportAside>
          }
        >
          <ReportErrorSummary
            errors={errors}
            submitCount={formState.submitCount}
            onShowField={showReportField}
          />
          {props.subject}
          <div className="space-y-9 pt-5">
            <Section title="Rating">
              <RatingField
                control={control}
                name="performanceId"
                scales={scales}
                errorMessage={formState.errors.performanceId?.message}
              />
            </Section>
            <ReportNoteField
              isBadResult={rating !== undefined && rating.rank > (scales?.length ?? 0) / 2}
              settings={settings}
            />
            <ReportSettings
              title={props.emulatorName ? `${props.emulatorName} settings` : 'Settings'}
              settings={settings}
              origin={props.settingsOrigin}
              actions={props.settingsActions}
            />
            {settings.length === 0 && props.settingsFallback}
          </div>
        </AsideLayout>
      </LockableFieldset>
    </form>
  )
}
