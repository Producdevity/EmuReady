'use client'

import { type FocusEventHandler, type ReactNode, type SubmitEventHandler, useMemo } from 'react'
import { useController, useFormContext, useWatch } from 'react-hook-form'
import { type RenderedCustomField } from '@/app/listings/components/shared/CustomFieldRenderer'
import { RatingField } from '@/app/listings/components/shared/fields/RatingField'
import { AsideLayout, Card, DetailRow } from '@/components/ui'
import { api } from '@/lib/api'
import { MarkdownEditor } from '@/lib/dynamic-imports'
import { preventFieldEnterSubmit } from './preventFieldEnterSubmit'
import { getReportErrors } from './report-errors'
import { type ReportResultValues } from './report-form.types'
import { ReportErrorSummary } from './ReportErrorSummary'
import { ReportSettings } from './ReportSettings'
import { countChangedSettings, groupSettings } from './setting-groups'
import { showReportField } from './showReportField'

interface Props {
  title: string
  notice?: ReactNode
  /** What the report is about, above the rating. */
  subject: ReactNode
  /** The rows of the summary above the rating. */
  subjectRows: readonly { label: string; value: string | undefined }[]
  emulatorName: string | undefined
  settings: readonly RenderedCustomField[]
  settingsActions?: ReactNode
  settingsFallback?: ReactNode
  isLocked: boolean
  onSubmit: SubmitEventHandler<HTMLFormElement>
  onFocusCapture?: FocusEventHandler<HTMLFormElement>
  actions: ReactNode
}

/** Stands inside a `FormProvider` with the values of the report. */
export function ReportForm(props: Props) {
  const form = useFormContext<ReportResultValues>()
  const { control, formState } = form
  const scales = api.performanceScales.get.useQuery().data
  const notes = useController({ control, name: 'notes' })
  const performanceId = useWatch({ control, name: 'performanceId' })
  const answers = useWatch({ control, name: 'customFieldValues' })

  const settings = useMemo(() => groupSettings(props.settings), [props.settings])
  const allSettings = [...settings.shown, ...settings.groups.flatMap((group) => group.settings)]
  const errors = getReportErrors(
    formState.errors,
    allSettings.map((setting) => setting.index),
  )

  const rows = [
    ...props.subjectRows,
    { label: 'Rating', value: scales?.find((scale) => scale.id === performanceId)?.label },
  ]

  return (
    <form
      ref={preventFieldEnterSubmit}
      noValidate
      onSubmit={props.onSubmit}
      onFocusCapture={props.onFocusCapture}
      className="page-width pt-5 pb-16 desk:pt-7"
    >
      <h1 className="text-title">{props.title}</h1>
      {props.notice && <div className="mt-4">{props.notice}</div>}
      <fieldset disabled={props.isLocked} className="mt-5 min-w-0">
        <AsideLayout
          aside={
            <Card>
              <h2 className="text-section">Summary</h2>
              <dl className="my-3 divide-y divide-line">
                {rows.map((row) => (
                  <DetailRow key={row.label} label={row.label} className="px-0">
                    {row.value ?? 'Not chosen'}
                  </DetailRow>
                ))}
                {allSettings.length > 0 && (
                  <DetailRow label="Settings" className="px-0">
                    {`${countChangedSettings(allSettings, answers)} of ${allSettings.length} changed`}
                  </DetailRow>
                )}
              </dl>
              {props.actions}
            </Card>
          }
        >
          <ReportErrorSummary
            errors={errors}
            submitCount={formState.submitCount}
            onShowField={showReportField}
          />
          {props.subject}
          <RatingField
            control={control}
            name="performanceId"
            scales={scales}
            errorMessage={formState.errors.performanceId?.message}
          />
          <Card>
            <MarkdownEditor
              {...notes.field}
              id="notes"
              label="Note"
              value={notes.field.value ?? ''}
              placeholder="Frame rate, problems, how long you played"
              rows={6}
              maxLength={5000}
              error={notes.fieldState.error?.message}
            />
          </Card>
          {allSettings.length > 0 ? (
            <ReportSettings
              {...settings}
              title={props.emulatorName ? `${props.emulatorName} settings` : 'Settings'}
              answers={answers}
              actions={props.settingsActions}
            />
          ) : (
            props.settingsFallback
          )}
        </AsideLayout>
      </fieldset>
    </form>
  )
}
