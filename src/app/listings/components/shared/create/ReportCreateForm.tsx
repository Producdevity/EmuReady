'use client'

import Link from 'next/link'
import { type ReactNode, type SubmitEventHandler } from 'react'
import { type Control, type FieldErrors } from 'react-hook-form'
import { CustomFieldsFormSection } from '@/app/listings/components/shared/CustomFieldsFormSection'
import { type FieldBinding } from '@/app/listings/components/shared/field-binding'
import { FormValidationSummary } from '@/app/listings/components/shared/FormValidationSummary'
import { ListingFormAuthGuard } from '@/app/listings/components/shared/ListingFormAuthGuard'
import { EmulatorSelector } from '@/app/listings/components/shared/selectors/EmulatorSelector'
import { GameSelector } from '@/app/listings/components/shared/selectors/GameSelector'
import { PerformanceSelector } from '@/app/listings/components/shared/selectors/PerformanceSelector'
import { Button } from '@/components/ui'
import { type ReportFormValues } from '@/features/reports/create/shared/report-create-form.schemas'
import { api } from '@/lib/api'
import { MarkdownEditor } from '@/lib/dynamic-imports'
import { cn } from '@/lib/utils'
import { type ListingType } from '@/schemas/common'
import { ConfigImportField } from './ConfigImportField'
import { preventFieldEnterSubmit } from './preventFieldEnterSubmit'
import { type ReportCreate } from './useReportCreate'

const PANEL_CLASS = 'bg-white dark:bg-gray-800 p-8 rounded-lg shadow-xl'

const TITLES: Record<ListingType, string> = {
  handheld: 'Create a Handheld Compatibility Report',
  pc: 'Create a PC Compatibility Report',
}

interface Props {
  report: ReportCreate
  control: Control<ReportFormValues, unknown, unknown>
  errors: FieldErrors<ReportFormValues>
  game: FieldBinding<string>
  emulator: FieldBinding<string>
  notes: FieldBinding<string | null | undefined>
  isSubmitting: boolean
  onSubmit: SubmitEventHandler<HTMLFormElement>
  hardware: ReactNode
  hardwareShortcuts?: ReactNode
}

export function ReportCreateForm(props: Props) {
  const performanceScalesQuery = api.performanceScales.get.useQuery()
  const report = props.report
  const customFields = report.customFields

  return (
    <ListingFormAuthGuard
      isLoading={report.currentUser.isLoading}
      isAuthenticated={Boolean(report.currentUser.id)}
    >
      <div className="container mx-auto py-12 px-4 sm:px-6 lg:px-8 max-w-[1600px]">
        <h1 className="text-3xl font-bold text-center text-gray-900 dark:text-white mb-8">
          {TITLES[report.reportType]}
        </h1>
        <form
          ref={preventFieldEnterSubmit}
          onSubmit={props.onSubmit}
          onFocusCapture={report.analytics.handleFormFocus}
          className="grid grid-cols-1 lg:grid-cols-2 gap-8"
        >
          <div className={cn('space-y-6', PANEL_CLASS)}>
            {props.hardwareShortcuts}

            <div>
              <GameSelector
                game={report.target.game}
                onChange={report.target.selectGame}
                errorMessage={props.game.fieldState.error?.message}
                ref={props.game.field.ref}
              />
              {!report.target.game && (
                <div className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                  Can&apos;t find your game?{' '}
                  <Link
                    href="/games/new/search/v2"
                    className="text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 underline"
                  >
                    Add it here
                  </Link>
                </div>
              )}
            </div>

            {props.hardware}

            <EmulatorSelector
              game={report.target.game}
              emulator={report.target.emulator}
              onChange={report.target.selectEmulator}
              errorMessage={props.emulator.fieldState.error?.message}
              ref={props.emulator.field.ref}
            />

            <PerformanceSelector
              control={props.control}
              name="performanceId"
              performanceScalesData={performanceScalesQuery.data}
              errorMessage={props.errors.performanceId?.message}
            />

            <MarkdownEditor
              {...props.notes.field}
              value={props.notes.field.value ?? ''}
              placeholder="Share your experience, settings, or any additional details..."
              rows={4}
              label="Notes"
              id="notes"
              maxLength={5000}
              error={props.notes.fieldState.error?.message}
            />

            <ConfigImportField configImport={report.configImport} />
          </div>

          <div className="space-y-6">
            {customFields.isLoading && (
              <div className={PANEL_CLASS}>
                <p className="text-center py-4 text-gray-500 dark:text-gray-400">
                  Loading emulator-specific fields...
                </p>
              </div>
            )}

            {report.showCustomFields && (
              <div className={PANEL_CLASS}>
                {report.lastSettings.available && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="mb-4"
                    disabled={props.isSubmitting}
                    onClick={report.lastSettings.apply}
                  >
                    Use last settings
                  </Button>
                )}
                <CustomFieldsFormSection
                  parsedCustomFields={customFields.fields}
                  control={props.control}
                  answerName={(index) => `customFieldValues.${index}.value` as const}
                  answerError={(index) => props.errors.customFieldValues?.[index]?.value?.message}
                  emulatorName={customFields.emulatorName}
                  highlightedFieldIds={report.configImport.highlightedFieldIds}
                  variant="inline"
                />
              </div>
            )}

            {!report.hasEmulator && (
              <div
                className={cn(
                  PANEL_CLASS,
                  'border-2 border-dashed border-gray-300 dark:border-gray-700',
                )}
              >
                <p className="text-center text-gray-500 dark:text-gray-400">
                  Select an emulator to configure emulator-specific settings
                </p>
              </div>
            )}
          </div>

          <div className="lg:col-span-2 space-y-6">
            <FormValidationSummary
              errors={props.errors}
              customFieldDefinitions={customFields.fields}
            />

            <div className="flex justify-end">
              <Button
                type="submit"
                variant="primary"
                isLoading={props.isSubmitting}
                disabled={props.isSubmitting}
                size="lg"
              >
                Create Compatibility Report
              </Button>
            </div>
          </div>
        </form>
      </div>
    </ListingFormAuthGuard>
  )
}
