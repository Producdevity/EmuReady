'use client'

import { Loader2, Upload } from 'lucide-react'
import Link from 'next/link'
import { type ReactNode, type SubmitEventHandler } from 'react'
import { type Control, type FieldErrors, type FieldPath, type FieldValues } from 'react-hook-form'
import { CustomFieldsFormSection } from '@/app/listings/components/shared/CustomFieldsFormSection'
import { type FieldBinding } from '@/app/listings/components/shared/field-binding'
import { FormValidationSummary } from '@/app/listings/components/shared/FormValidationSummary'
import { ListingFormAuthGuard } from '@/app/listings/components/shared/ListingFormAuthGuard'
import { EmulatorSelector } from '@/app/listings/components/shared/selectors/EmulatorSelector'
import { GameSelector } from '@/app/listings/components/shared/selectors/GameSelector'
import { PerformanceSelector } from '@/app/listings/components/shared/selectors/PerformanceSelector'
import { Button } from '@/components/ui'
import { api } from '@/lib/api'
import { MarkdownEditor } from '@/lib/dynamic-imports'
import { cn } from '@/lib/utils'
import { formatCountLabel } from '@/utils/text'
import { preventFieldEnterSubmit } from './preventFieldEnterSubmit'
import { REPORT_CREATE_COPY } from './report-create.copy'
import { type ConfigImport } from './useConfigImport'
import { type ReportCreate } from './useReportCreate'

const PANEL_CLASS = 'bg-white dark:bg-gray-800 p-8 rounded-lg shadow-xl'

interface Props<TValues extends FieldValues> {
  report: ReportCreate
  control: Control<TValues>
  errors: FieldErrors<TValues>
  game: FieldBinding<string>
  emulator: FieldBinding<string>
  notes: FieldBinding<string | null | undefined>
  performanceName: FieldPath<TValues>
  performanceError: string | undefined
  answerName: (index: number) => FieldPath<TValues>
  answerError: (index: number) => string | undefined
  isSubmitting: boolean
  onSubmit: SubmitEventHandler<HTMLFormElement>
  /** Hardware inputs, shown between the game and the emulator. */
  hardware: ReactNode
  /** Shortcuts that fill the hardware, shown above the game. */
  hardwareShortcuts?: ReactNode
}

export function ReportCreateForm<TValues extends FieldValues>(props: Props<TValues>) {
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
          {REPORT_CREATE_COPY[report.reportType].title}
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
              name={props.performanceName}
              performanceScalesData={performanceScalesQuery.data}
              errorMessage={props.performanceError}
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

            {customFields.fields.length > 0 && (
              <div className={PANEL_CLASS}>
                {report.lastSettings.available && (
                  <Button
                    type="button"
                    variant="outline"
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
                  answerName={props.answerName}
                  answerError={props.answerError}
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

interface ConfigImportFieldProps {
  configImport: ConfigImport
}

function ConfigImportField(props: ConfigImportFieldProps) {
  const configImport = props.configImport
  if (!configImport.fileExtension) return null

  return (
    <div>
      <label
        htmlFor="emulator-config-upload"
        className={cn(
          'group relative flex w-full flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-emerald-400/60 bg-emerald-500/10 p-6 text-center transition focus-within:ring-2 focus-within:ring-emerald-400 hover:border-emerald-400 hover:bg-emerald-500/15 sm:flex-row sm:gap-4 sm:text-left',
          configImport.isImporting && 'cursor-progress opacity-80',
        )}
      >
        <input
          id="emulator-config-upload"
          type="file"
          accept={configImport.fileExtension}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          onChange={(event) => void configImport.upload(event)}
        />
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg transition-transform duration-200 group-hover:scale-105">
          {configImport.isImporting ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <Upload className="h-5 w-5" />
          )}
        </div>
        <div className="mt-4 sm:mt-0 sm:text-left">
          <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-200">
            Import {configImport.emulatorName} config ({configImport.fileExtension})
          </p>
          <p className="mt-1 text-xs text-gray-600 dark:text-gray-300">
            We&apos;ll auto-fill matching fields from your {configImport.emulatorName} configuration
            file.
          </p>
        </div>
      </label>
      {configImport.error && (
        <p className="mt-2 text-sm text-red-500 dark:text-red-400">{configImport.error}</p>
      )}
      {configImport.summary && (
        <p className="mt-3 text-sm text-gray-600 dark:text-gray-300">
          Filled {formatCountLabel('field', configImport.summary.filled)}.
          {configImport.summary.missing.length > 0 && (
            <> Missing: {configImport.summary.missing.join(', ')}.</>
          )}
        </p>
      )}
    </div>
  )
}
