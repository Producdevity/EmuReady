'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'next/navigation'
import { useState, useEffect } from 'react'
import { useForm, Controller, useWatch } from 'react-hook-form'
import { type z } from 'zod'
import { FormValidationSummary, renderCustomField } from '@/app/listings/components/shared'
import { useEmulatorCustomFields } from '@/app/listings/hooks/useEmulatorCustomFields'
import {
  Button,
  ApprovalStatusBadge,
  Autocomplete,
  LocalizedDate,
  Select,
  type SelectChoice,
  TextArea,
} from '@/components/ui'
import { useEmulatorOptions } from '@/features/emulators/client/hooks/useEmulatorOptions'
import { toGameOption, useGameOptions } from '@/features/games/client/hooks/useGameOptions'
import {
  toDeviceOption,
  useDeviceOptions,
} from '@/features/hardware/device/client/hooks/useDeviceOptions'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { UpdateListingAdminSchema } from '@/schemas/listing'
import { type RouterOutput } from '@/types/trpc'
import getErrorMessage from '@/utils/getErrorMessage'
import { ApprovalStatus, CustomFieldType } from '@orm'

const STATUS_OPTIONS: SelectChoice<ApprovalStatus>[] = [
  { value: ApprovalStatus.PENDING, label: 'Pending' },
  { value: ApprovalStatus.APPROVED, label: 'Approved' },
  { value: ApprovalStatus.REJECTED, label: 'Rejected' },
]

type ListingForEdit = NonNullable<RouterOutput['listings']['getForEdit']>
type UpdateListingFormData = z.infer<typeof UpdateListingAdminSchema>

interface Props {
  listing: ListingForEdit
}

function ListingEditForm(props: Props) {
  const router = useRouter()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const utils = api.useUtils()

  const gameOptions = useGameOptions()
  const deviceOptions = useDeviceOptions()
  const emulatorOptions = useEmulatorOptions()

  const performanceScalesQuery = api.performanceScales.get.useQuery()

  const updateListing = api.listings.updateListingAdmin.useMutation({
    onSuccess: () => {
      toast.success('Compatibility Report updated')
      utils.listings.getAllListings.invalidate().catch(console.error)
      utils.listings.getForEdit.invalidate({ id: props.listing.id }).catch(console.error)
      router.push('/admin/listings')
    },
    onError: (error) => {
      toast.error(`Failed to update the Compatibility Report: ${getErrorMessage(error)}`)
      console.error('Error updating listing:', error)
      setIsSubmitting(false)
    },
  })

  // Prepare default values
  const defaultCustomFieldValues = props.listing.customFieldValues.map((cfv) => ({
    customFieldDefinitionId: cfv.customFieldDefinition.id,
    value: cfv.value,
  }))

  const { register, handleSubmit, formState, setValue, control, getValues } =
    useForm<UpdateListingFormData>({
      resolver: zodResolver(UpdateListingAdminSchema),
      defaultValues: {
        id: props.listing.id,
        gameId: props.listing.gameId,
        deviceId: props.listing.deviceId,
        emulatorId: props.listing.emulatorId,
        performanceId: props.listing.performanceId,
        notes: props.listing.notes ?? '',
        status: props.listing.status,
        customFieldValues: defaultCustomFieldValues,
      },
    })

  // Watch for selected emulator to fetch its custom fields
  const selectedEmulatorId = useWatch({ control, name: 'emulatorId' })
  const { fields: customFields } = useEmulatorCustomFields(selectedEmulatorId)

  useEffect(() => {
    if (customFields.length === 0) return

    // Compare current custom field definition IDs with incoming
    const current = getValues('customFieldValues') ?? []
    const currentIds = current.map((v) => v.customFieldDefinitionId)
    const incomingIds = customFields.map((f) => f.id)
    const sameIds =
      currentIds.length === incomingIds.length && currentIds.every((id, i) => id === incomingIds[i])
    if (sameIds) return

    // Preserve in-progress values when possible
    const newCustomFieldValues = customFields.map((field) => {
      const existingValue = current.find((v) => v.customFieldDefinitionId === field.id)

      let value: unknown = existingValue?.value

      if (value === null || value === undefined) {
        if (field.defaultValue !== null && field.defaultValue !== undefined) {
          value = field.defaultValue
        } else if (field.type === CustomFieldType.BOOLEAN) {
          value = false
        } else {
          value = null
        }
      }

      return {
        customFieldDefinitionId: field.id,
        value,
      }
    })

    setValue('customFieldValues', newCustomFieldValues)
  }, [customFields, setValue, getValues])

  const onSubmit = (data: UpdateListingFormData) => {
    setIsSubmitting(true)
    updateListing.mutate({
      ...data,
      id: props.listing.id,
    })
  }

  const customFieldDefinitionsForSummary = customFields.map((field) => ({
    id: field.id,
    label: field.label,
    name: field.name,
  }))

  const fieldLabels: Record<string, string> = {
    gameId: 'Game',
    deviceId: 'Device',
    emulatorId: 'Emulator',
    performanceId: 'Performance scale',
    status: 'Status',
    notes: 'Notes',
  }

  return (
    <div className="max-w-4xl">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
        {/* Header Info */}
        <div className="mb-6 p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                Compatibility Report Details
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">ID: {props.listing.id}</p>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Author: {props.listing.author?.name ?? 'Unknown'}
              </p>
            </div>
            <div className="text-right">
              <ApprovalStatusBadge status={props.listing.status} />
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                Created: <LocalizedDate date={props.listing.createdAt} format="date" />
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <input type="hidden" {...register('id')} />

          {/* Game Selection */}
          <div>
            <Controller
              name="gameId"
              control={control}
              render={({ field }) => (
                <Autocomplete
                  label="Game"
                  value={field.value}
                  onChange={(value) => field.onChange(value ?? '')}
                  onBlur={field.onBlur}
                  ref={field.ref}
                  options={gameOptions}
                  selectedOption={toGameOption(props.listing.game)}
                  placeholder="Search for a game..."
                  searchPlaceholder="Search for a game..."
                  aria-required
                  aria-invalid={formState.errors.gameId ? true : undefined}
                  aria-describedby={formState.errors.gameId ? 'gameId-error' : undefined}
                />
              )}
            />
            {formState.errors.gameId && (
              <p id="gameId-error" className="mt-1 text-sm text-red-600 dark:text-red-400">
                {formState.errors.gameId.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Device Selection */}
            <div>
              <Controller
                name="deviceId"
                control={control}
                render={({ field }) => (
                  <Autocomplete
                    label="Device"
                    value={field.value}
                    onChange={(value) => field.onChange(value ?? '')}
                    onBlur={field.onBlur}
                    ref={field.ref}
                    options={deviceOptions}
                    selectedOption={toDeviceOption(props.listing.device)}
                    placeholder="Search for a device..."
                    searchPlaceholder="Search for a device..."
                    aria-required
                    aria-invalid={formState.errors.deviceId ? true : undefined}
                    aria-describedby={formState.errors.deviceId ? 'deviceId-error' : undefined}
                  />
                )}
              />
              {formState.errors.deviceId && (
                <p id="deviceId-error" className="mt-1 text-sm text-red-600 dark:text-red-400">
                  {formState.errors.deviceId.message}
                </p>
              )}
            </div>

            {/* Emulator Selection */}
            <div>
              <Controller
                name="emulatorId"
                control={control}
                render={({ field }) => (
                  <Autocomplete
                    label="Emulator"
                    value={field.value}
                    onChange={(value) => field.onChange(value ?? '')}
                    onBlur={field.onBlur}
                    ref={field.ref}
                    options={emulatorOptions}
                    selectedOption={{
                      id: props.listing.emulator.id,
                      name: props.listing.emulator.name,
                    }}
                    placeholder="Search for an emulator..."
                    searchPlaceholder="Search for an emulator..."
                    aria-required
                    aria-invalid={formState.errors.emulatorId ? true : undefined}
                    aria-describedby={formState.errors.emulatorId ? 'emulatorId-error' : undefined}
                  />
                )}
              />
              {formState.errors.emulatorId && (
                <p id="emulatorId-error" className="mt-1 text-sm text-red-600 dark:text-red-400">
                  {formState.errors.emulatorId.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Performance Scale Selection */}
            <div>
              <Controller
                name="performanceId"
                control={control}
                render={({ field }) => (
                  <Select
                    label="Performance Scale"
                    options={
                      performanceScalesQuery.data?.map((scale) => ({
                        value: scale.id.toString(),
                        label: scale.label,
                      })) ?? []
                    }
                    value={field.value.toString()}
                    onChange={(value) => field.onChange(parseInt(value, 10))}
                    onBlur={field.onBlur}
                    aria-invalid={!!formState.errors.performanceId}
                    aria-describedby={
                      formState.errors.performanceId ? 'performanceId-error' : undefined
                    }
                  />
                )}
              />
              {formState.errors.performanceId && (
                <p id="performanceId-error" className="mt-1 text-sm text-red-600 dark:text-red-400">
                  {formState.errors.performanceId.message}
                </p>
              )}
            </div>

            {/* Status Selection */}
            <div>
              <Controller
                name="status"
                control={control}
                render={({ field }) => (
                  <Select
                    label="Status"
                    options={STATUS_OPTIONS}
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    aria-invalid={!!formState.errors.status}
                    aria-describedby={formState.errors.status ? 'status-error' : undefined}
                  />
                )}
              />
              {formState.errors.status && (
                <p id="status-error" className="mt-1 text-sm text-red-600 dark:text-red-400">
                  {formState.errors.status.message}
                </p>
              )}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label
              htmlFor="notes"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
            >
              Notes
            </label>
            <TextArea
              id="notes"
              {...register('notes')}
              rows={4}
              placeholder="Additional notes about this report..."
              aria-invalid={!!formState.errors.notes}
              aria-describedby={formState.errors.notes ? 'notes-error' : undefined}
            />
            {formState.errors.notes && (
              <p id="notes-error" className="mt-1 text-sm text-red-600 dark:text-red-400">
                {formState.errors.notes.message}
              </p>
            )}
          </div>

          {/* Custom Fields */}
          {customFields.length > 0 && (
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                Custom Fields for Selected Emulator
              </h3>
              <div className="space-y-4">
                {customFields.map((fieldDef, index) =>
                  renderCustomField({
                    fieldDef,
                    index,
                    control,
                    formErrors: formState.errors,
                  }),
                )}
              </div>
            </div>
          )}

          <FormValidationSummary
            errors={formState.errors}
            customFieldDefinitions={customFieldDefinitionsForSummary}
            fieldLabels={fieldLabels}
          />

          {/* Form Actions */}
          <div className="flex justify-end gap-3 pt-6 border-t border-gray-200 dark:border-gray-700">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push('/admin/listings')}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={isSubmitting}
              disabled={isSubmitting || !formState.isDirty}
            >
              Save Changes
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default ListingEditForm
