'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, Upload } from 'lucide-react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { useForm, Controller, useWatch } from 'react-hook-form'
import '@/shared/emulator-config/eden'
import '@/shared/emulator-config/azahar'
import '@/shared/emulator-config/gamenative'
import { DeviceSelector } from '@/app/listings/components/shared/selectors/DeviceSelector'
import { EmulatorSelector } from '@/app/listings/components/shared/selectors/EmulatorSelector'
import { GameSelector } from '@/app/listings/components/shared/selectors/GameSelector'
import { PerformanceSelector } from '@/app/listings/components/shared/selectors/PerformanceSelector'
import { useEmulatorCustomFields } from '@/app/listings/hooks/useEmulatorCustomFields'
import { useFormKeyDown } from '@/app/listings/hooks/useFormKeyDown'
import { useReportTarget } from '@/app/listings/hooks/useReportTarget'
import { Button, LoadingSpinner } from '@/components/ui'
import { DRIVER_VERSION_FIELD_NAME } from '@/constants/customFields'
import { useListedDriverValue } from '@/features/custom-fields/driver/client/hooks/useListedDriverValue'
import { type DeviceChoice } from '@/features/hardware/device/client/hooks/useDeviceOptions'
import { useSubmitWithHumanVerification } from '@/features/human-verification/client'
import { useLastEmulatorSettings } from '@/features/reports/last-settings/client/useLastEmulatorSettings'
import { useReportFormAnalytics } from '@/hooks/useReportFormAnalytics'
import { api } from '@/lib/api'
import { MarkdownEditor } from '@/lib/dynamic-imports'
import toast from '@/lib/toast'
import { cn } from '@/lib/utils'
import { type EmulatorConfigImportResult } from '@/shared/emulator-config'
import { type RouterInput } from '@/types/trpc'
import { getCustomFieldDefaultValue } from '@/utils/custom-fields'
import getErrorMessage from '@/utils/getErrorMessage'
import { formatCountLabel } from '@/utils/text'
import {
  CustomFieldsFormSection,
  FormValidationSummary,
  ListingFormAuthGuard,
} from '../components/shared'
import createDynamicListingSchema from './form-schemas/createDynamicListingSchema'
import listingFormSchema from './form-schemas/listingFormSchema'
import { useEmulatorConfigImporter } from './hooks/useEmulatorConfigImporter'

export type ListingFormValues = RouterInput['listings']['create']

const HIGHLIGHT_DURATION_MS = 1800
type ImportSummary = { filled: number; missing: string[] }
type ImportFeedbackState = {
  emulatorSlug: string | null
  highlightedFieldIds: string[]
  summary: ImportSummary | null
}

const EMPTY_IMPORT_FEEDBACK: ImportFeedbackState = {
  emulatorSlug: null,
  highlightedFieldIds: [],
  summary: null,
}

function AddListingPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const utils = api.useUtils()
  const submitWithHumanVerification = useSubmitWithHumanVerification()

  const gameIdFromUrl = searchParams.get('gameId')

  const [device, setDevice] = useState<DeviceChoice | null>(null)
  const [importFeedback, setImportFeedback] = useState<ImportFeedbackState>(EMPTY_IMPORT_FEEDBACK)
  const schemaRef = useRef<ReturnType<typeof createDynamicListingSchema>>(listingFormSchema)
  const previousCustomFieldIdsKeyRef = useRef('')
  const importHighlightTimeoutRef = useRef<number | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const latestImportRef = useRef(0)

  const form = useForm<ListingFormValues>({
    resolver: (values, context, options) =>
      zodResolver(schemaRef.current)(values, context, options),
    defaultValues: {
      gameId: '',
      deviceId: '',
      emulatorId: '',
      performanceId: undefined,
      notes: '',
      customFieldValues: [],
    },
  })

  const selectedEmulatorId = useWatch({ control: form.control, name: 'emulatorId' })

  const customFields = useEmulatorCustomFields(selectedEmulatorId)
  const parsedCustomFields = customFields.fields
  const getListedDriverValue = useListedDriverValue()
  const target = useReportTarget({
    gameIdFromUrl,
    onGameChange: (gameId) => setCoreField('gameId', gameId),
    onEmulatorChange: (emulatorId) => {
      latestImportRef.current += 1
      setCoreField('emulatorId', emulatorId)
      form.setValue('customFieldValues', [])
      setImportFeedback(EMPTY_IMPORT_FEEDBACK)
    },
  })

  function setCoreField(name: 'gameId' | 'deviceId' | 'emulatorId', value: string) {
    form.setValue(name, value, { shouldValidate: form.formState.isSubmitted })
  }

  const customFieldIdsKey = useMemo(
    () => parsedCustomFields.map((field) => field.id).join('|'),
    [parsedCustomFields],
  )
  const emulatorName = target.emulator?.name ?? ''
  const normalizedEmulatorName = emulatorName.trim().toLowerCase()
  const importerSlugMap: Record<string, 'eden' | 'azahar' | 'gamenative'> = {
    eden: 'eden',
    azahar: 'azahar',
    gamenative: 'gamenative',
  }
  const selectedEmulatorSlug = importerSlugMap[normalizedEmulatorName] ?? null
  const importSummary =
    importFeedback.emulatorSlug === selectedEmulatorSlug ? importFeedback.summary : null
  const highlightedFieldIds =
    importFeedback.emulatorSlug === selectedEmulatorSlug ? importFeedback.highlightedFieldIds : []

  async function applyImport(result: EmulatorConfigImportResult, importId: number) {
    const driverFieldId = parsedCustomFields.find(
      (field) => field.name === DRIVER_VERSION_FIELD_NAME,
    )?.id
    const importedValues = await Promise.all(
      result.values.map(async ({ id, value }) => ({
        id,
        value:
          id === driverFieldId && typeof value === 'string'
            ? await getListedDriverValue(value)
            : value,
      })),
    )
    // Another import or emulator replaced this one while the driver was looked up.
    if (importId !== latestImportRef.current) return

    const currentValues = form.getValues('customFieldValues') ?? []
    const valueMap = new Map(importedValues.map((entry) => [entry.id, entry.value]))

    const nextValues = parsedCustomFields.map((field) => {
      const explicitValue = valueMap.has(field.id) ? valueMap.get(field.id) : undefined
      const existingValue = currentValues.find(
        (cv) => cv.customFieldDefinitionId === field.id,
      )?.value
      const fallbackValue =
        explicitValue ?? existingValue ?? getCustomFieldDefaultValue(field, field.parsedOptions)

      return {
        customFieldDefinitionId: field.id,
        value: fallbackValue,
      }
    })

    form.setValue('customFieldValues', nextValues, { shouldDirty: true, shouldValidate: true })
    void form.trigger('customFieldValues')

    const changedCount = importedValues.reduce((count, entry) => {
      const previousValue = currentValues.find(
        (cv) => cv.customFieldDefinitionId === entry.id,
      )?.value
      return previousValue === entry.value ? count : count + 1
    }, 0)

    const uniqueMissing = Array.from(new Set(result.missing))
    const nextHighlightedFieldIds = result.values.map((entry) => entry.id)
    setImportFeedback({
      emulatorSlug: selectedEmulatorSlug,
      highlightedFieldIds: nextHighlightedFieldIds,
      summary: { filled: changedCount, missing: uniqueMissing },
    })
    if (importHighlightTimeoutRef.current) {
      window.clearTimeout(importHighlightTimeoutRef.current)
    }
    importHighlightTimeoutRef.current = window.setTimeout(() => {
      setImportFeedback((currentFeedback) => {
        if (currentFeedback.emulatorSlug !== selectedEmulatorSlug) return currentFeedback
        return { ...currentFeedback, highlightedFieldIds: [] }
      })
    }, HIGHLIGHT_DURATION_MS)

    const changedFieldsMessage =
      changedCount > 0
        ? `Filled ${formatCountLabel('field', changedCount)}.`
        : 'No matching fields were filled.'

    toast.success(`Imported configuration. ${changedFieldsMessage}`)

    if (uniqueMissing.length > 0) {
      toast.info(`Review manually: ${uniqueMissing.join(', ')}`)
    }

    result.warnings.forEach((warning) => toast.warning(warning))
  }

  const performanceScalesQuery = api.listings.performanceScales.useQuery()

  const {
    importFile: importEmulatorConfig,
    isImporting: isImportingConfig,
    error: importError,
    supportedFileTypes,
  } = useEmulatorConfigImporter({
    emulatorSlug: selectedEmulatorSlug,
    fields: parsedCustomFields,
  })

  async function handleConfigUpload(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    const file = input.files?.[0]
    if (!file) return

    const importId = ++latestImportRef.current
    try {
      await importEmulatorConfig(file, (result) => applyImport(result, importId))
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

  const showConfigImporter = selectedEmulatorSlug !== null && parsedCustomFields.length > 0
  const supportedExtensions = supportedFileTypes.map((type) => `.${type}`).join(',') || '.ini'
  const supportedExtensionsLabel =
    supportedFileTypes.length === 0
      ? '.ini'
      : supportedFileTypes
          .map((type) => `.${type}`)
          .join(supportedFileTypes.length > 1 ? ' or ' : '')
  const configUploadInputId = `${selectedEmulatorSlug || 'emulator'}-config-upload`

  const currentUserQuery = api.users.me.useQuery()
  const currentSettings = useWatch({ control: form.control, name: 'customFieldValues' })
  const lastSettings = useLastEmulatorSettings({
    userId: currentUserQuery.data?.id,
    emulatorId: selectedEmulatorId,
    fields: parsedCustomFields,
    enabled: customFields.isReady,
    values: currentSettings,
    blocked: Boolean(form.formState.dirtyFields.customFieldValues) || importSummary !== null,
  })

  useEffect(() => {
    return () => {
      if (importHighlightTimeoutRef.current) {
        window.clearTimeout(importHighlightTimeoutRef.current)
      }
    }
  }, [])

  const { handleKeyDown } = useFormKeyDown()

  // Sync custom field defaults when emulator-specific definitions change.
  useEffect(() => {
    schemaRef.current = createDynamicListingSchema(parsedCustomFields)
    if (previousCustomFieldIdsKeyRef.current === customFieldIdsKey) return
    previousCustomFieldIdsKeyRef.current = customFieldIdsKey

    const currentValues = form.getValues()
    form.reset(currentValues)

    const currentCustomValues = form.getValues('customFieldValues') ?? []
    const newCustomValues = parsedCustomFields.map((field) => {
      const existingValueObj = currentCustomValues.find(
        (cv) => cv.customFieldDefinitionId === field.id,
      )
      if (existingValueObj) return existingValueObj

      const defaultValue = getCustomFieldDefaultValue(field, field.parsedOptions)

      return {
        customFieldDefinitionId: field.id,
        value: defaultValue,
      }
    })
    form.setValue('customFieldValues', newCustomValues)
  }, [customFieldIdsKey, form, parsedCustomFields])

  const createListingMutation = api.listings.create.useMutation()
  const formAnalytics = useReportFormAnalytics('handheld')

  const onSubmit = async (data: ListingFormValues) => {
    if (!currentUserQuery.data?.id) {
      formAnalytics.trackSignedOut()
      return toast.error('You must be signed in to create a Compatibility Report.')
    }

    formAnalytics.trackSubmit()
    try {
      const result = await submitWithHumanVerification((humanVerificationToken) =>
        createListingMutation.mutateAsync({
          ...data,
          humanVerificationToken,
        }),
      )
      lastSettings.remember(result.authorId, result.emulatorId, data.customFieldValues)
      formAnalytics.trackCreate()

      // Invalidate queries to refresh data
      await utils.listings.get.invalidate()
      if (result.gameId) {
        await utils.games.byId.invalidate({ id: result.gameId })
      }

      toast.success('Handheld Report successfully submitted for review!')
      router.push('/listings')
    } catch (error) {
      formAnalytics.trackServerError()
      toast.error(`Error creating Handheld Report: ${getErrorMessage(error)}`)
    }
  }

  return (
    <ListingFormAuthGuard
      isLoading={currentUserQuery.isLoading}
      isAuthenticated={!!currentUserQuery.data?.id}
    >
      <div className="container mx-auto py-12 px-4 sm:px-6 lg:px-8 max-w-[1600px]">
        <h1 className="text-3xl font-bold text-center text-gray-900 dark:text-white mb-8">
          Create a Handheld Compatibility Report
        </h1>
        <form
          onSubmit={form.handleSubmit(onSubmit, formAnalytics.trackValidationError)}
          onFocusCapture={formAnalytics.handleFormFocus}
          onKeyDown={handleKeyDown}
          className="grid grid-cols-1 lg:grid-cols-2 gap-8"
        >
          {/* Left Column - Core Fields */}
          <div className="space-y-6 bg-white dark:bg-gray-800 p-8 rounded-lg shadow-xl">
            {/* Game Selection */}
            <div>
              <Controller
                name="gameId"
                control={form.control}
                render={({ field }) => (
                  <GameSelector
                    game={target.game}
                    onChange={target.selectGame}
                    errorMessage={form.formState.errors.gameId?.message}
                    ref={field.ref}
                  />
                )}
              />
              {!target.game && (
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

            {/* Device Selection */}
            <Controller
              name="deviceId"
              control={form.control}
              render={({ field }) => (
                <DeviceSelector
                  device={device}
                  onChange={(nextDevice) => {
                    setDevice(nextDevice)
                    setCoreField('deviceId', nextDevice?.id ?? '')
                  }}
                  errorMessage={form.formState.errors.deviceId?.message}
                  ref={field.ref}
                />
              )}
            />

            {/* Emulator Selection */}
            <Controller
              name="emulatorId"
              control={form.control}
              render={({ field }) => (
                <EmulatorSelector
                  game={target.game}
                  emulator={target.emulator}
                  onChange={target.selectEmulator}
                  errorMessage={form.formState.errors.emulatorId?.message}
                  ref={field.ref}
                />
              )}
            />

            {/* Performance Selection */}
            <div>
              <PerformanceSelector<ListingFormValues>
                control={form.control}
                name="performanceId"
                performanceScalesData={performanceScalesQuery.data}
                errorMessage={form.formState.errors.performanceId?.message}
              />
            </div>

            {/* Notes */}
            <div>
              <Controller
                name="notes"
                control={form.control}
                render={({ field }) => (
                  <MarkdownEditor
                    {...field}
                    placeholder="Share your experience, settings, or any additional details..."
                    rows={4}
                    label="Notes"
                    id="notes"
                    maxLength={5000}
                    error={form.formState.errors.notes?.message}
                  />
                )}
              />
            </div>

            {/* Emulator Config Import */}
            {showConfigImporter && (
              <div>
                <label
                  htmlFor={configUploadInputId}
                  className={cn(
                    'group relative flex w-full flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-emerald-400/60 bg-emerald-500/10 p-6 text-center transition focus-within:ring-2 focus-within:ring-emerald-400 hover:border-emerald-400 hover:bg-emerald-500/15 sm:flex-row sm:gap-4 sm:text-left',
                    isImportingConfig && 'cursor-progress opacity-80',
                  )}
                >
                  <input
                    ref={fileInputRef}
                    id={configUploadInputId}
                    type="file"
                    accept={supportedExtensions}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    onChange={handleConfigUpload}
                  />
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg transition-transform duration-200 group-hover:scale-105">
                    {isImportingConfig ? (
                      <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Upload className="h-5 w-5" aria-hidden="true" />
                    )}
                  </div>
                  <div className="mt-4 sm:mt-0 sm:text-left">
                    <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-200">
                      Import {emulatorName} config ({supportedExtensionsLabel})
                    </p>
                    <p className="mt-1 text-xs text-gray-600 dark:text-gray-300">
                      We&apos;ll auto-fill matching fields from your {emulatorName} configuration
                      file.
                    </p>
                  </div>
                </label>
                {importError && (
                  <p className="mt-2 text-sm text-red-500 dark:text-red-400">{importError}</p>
                )}
                {importSummary && (
                  <p className="mt-3 text-sm text-gray-600 dark:text-gray-300">
                    Filled {formatCountLabel('field', importSummary.filled)}.
                    {importSummary.missing.length > 0 && (
                      <> Missing: {importSummary.missing.join(', ')}.</>
                    )}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Right Column - Custom Fields */}
          <div className="space-y-6">
            {customFields.isLoading && (
              <div className="bg-white dark:bg-gray-800 p-8 rounded-lg shadow-xl">
                <p className="text-center py-4 text-gray-500 dark:text-gray-400">
                  Loading emulator-specific fields...
                </p>
              </div>
            )}

            {parsedCustomFields.length > 0 && (
              <div className="bg-white dark:bg-gray-800 p-8 rounded-lg shadow-xl">
                {lastSettings.available && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mb-4"
                    disabled={form.formState.isSubmitting}
                    onClick={() => {
                      const values = lastSettings.apply(
                        form.getValues('customFieldValues'),
                        form.getFieldState('customFieldValues').isDirty,
                      )
                      if (values)
                        form.setValue('customFieldValues', values, {
                          shouldDirty: true,
                          shouldValidate: true,
                        })
                    }}
                  >
                    Use last settings
                  </Button>
                )}
                <CustomFieldsFormSection
                  parsedCustomFields={parsedCustomFields}
                  control={form.control}
                  errors={form.formState.errors}
                  emulatorName={customFields.emulatorName}
                  highlightedFieldIds={highlightedFieldIds}
                  variant="inline"
                />
              </div>
            )}

            {!selectedEmulatorId && (
              <div className="bg-white dark:bg-gray-800 p-8 rounded-lg shadow-xl border-2 border-dashed border-gray-300 dark:border-gray-700">
                <p className="text-center text-gray-500 dark:text-gray-400">
                  Select an emulator to configure emulator-specific settings
                </p>
              </div>
            )}
          </div>

          {/* Bottom - Full Width */}
          <div className="lg:col-span-2 space-y-6">
            {/* Form Validation Summary */}
            <FormValidationSummary
              errors={form.formState.errors}
              customFieldDefinitions={parsedCustomFields}
            />

            <div className="flex justify-end">
              <Button
                type="submit"
                variant="primary"
                isLoading={createListingMutation.isPending}
                disabled={form.formState.isSubmitting ?? createListingMutation.isPending}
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

function NewListingPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center items-center min-h-96">
          <LoadingSpinner />
        </div>
      }
    >
      <AddListingPage />
    </Suspense>
  )
}

export default NewListingPage
