'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, type FormEvent } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { toast } from 'sonner'
import { FormValidationSummary, renderCustomField } from '@/app/listings/components/shared'
import { PerformanceSelector } from '@/app/listings/components/shared/selectors/PerformanceSelector'
import { initializeCustomFieldValues } from '@/app/listings/components/shared/utils/form-helpers'
import { Button, Input, Modal, LoadingSpinner, Select } from '@/components/ui'
import { PC_OS_OPTIONS } from '@/data/pc-os'
import { ReportEditNotice } from '@/features/reports/edit/client/ReportEditNotice'
import { type ReportEditAccess } from '@/features/reports/edit/shared/report-edit.schemas'
import { api } from '@/lib/api'
import { MarkdownEditor } from '@/lib/dynamic-imports'
import { UpdatePcListingUserSchema } from '@/schemas/pcListing'
import type { z } from 'zod'

type UpdatePcListingFormData = z.infer<typeof UpdatePcListingUserSchema>

interface Props {
  isOpen: boolean
  onClose: () => void
  pcListingId: string
  access: ReportEditAccess
  onSuccess?: () => void
}

function EditPcListingModal(props: Props) {
  const pcListingQuery = api.pcListings.getForUserEdit.useQuery(
    { id: props.pcListingId },
    {
      enabled: props.isOpen,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
    },
  )

  const performanceScalesQuery = api.listings.performanceScales.useQuery(undefined, {
    enabled: props.isOpen,
  })

  const updateMutation = api.pcListings.update.useMutation({
    onSuccess: () => {
      toast.success('PC Report updated')
      props.onClose()
      props.onSuccess?.()
    },
    onError: (error) => toast.error(error.message),
  })

  const { control, handleSubmit, formState, reset } = useForm<UpdatePcListingFormData>({
    resolver: zodResolver(UpdatePcListingUserSchema),
    mode: 'onSubmit',
    criteriaMode: 'all',
  })

  // Reset form when modal opens or PC listing data changes
  useEffect(() => {
    if (pcListingQuery.data && props.isOpen) {
      const defaultCustomFieldValues = initializeCustomFieldValues(
        pcListingQuery.data.customFieldValues,
        pcListingQuery.data.emulator.customFieldDefinitions,
      )

      reset({
        id: pcListingQuery.data.id,
        performanceId: pcListingQuery.data.performanceId,
        memorySize: pcListingQuery.data.memorySize,
        os: pcListingQuery.data.os,
        osVersion: pcListingQuery.data.osVersion,
        notes: pcListingQuery.data.notes || '',
        customFieldValues: defaultCustomFieldValues,
      })
    }
  }, [pcListingQuery.data, props.isOpen, reset])

  const onSubmit = (data: UpdatePcListingFormData) => {
    updateMutation.mutate(data)
  }

  const handleFormSubmit = (ev: FormEvent) => {
    ev.preventDefault()
    handleSubmit(onSubmit)()
  }

  if (!props.isOpen) return null

  return (
    <Modal
      isOpen={props.isOpen}
      onClose={props.onClose}
      title="Edit PC Report"
      closeOnBackdropClick={false}
      closeOnEscape={false}
      isBusy={updateMutation.isPending}
      size="lg"
    >
      <div className="space-y-4">
        <ReportEditNotice access={props.access} />
        {pcListingQuery.isPending && (
          <div className="flex items-center justify-center py-8">
            <LoadingSpinner text="Loading PC Compatibility Report details..." />
          </div>
        )}

        {pcListingQuery.error && (
          <div className="text-center py-8">
            <p className="text-red-600 dark:text-red-400">
              Failed to load PC Compatibility Report details: {pcListingQuery.error.message}
            </p>
          </div>
        )}

        {pcListingQuery.data && (
          <form onSubmit={handleFormSubmit} className="space-y-6">
            {/* Game Info (read-only) */}
            <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4">
              <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Report details (read-only)
              </h3>
              <div className="space-y-1 text-sm text-gray-600 dark:text-gray-400">
                <p>
                  <strong>Game:</strong> {pcListingQuery.data.game.title}
                </p>
                <p>
                  <strong>System:</strong> {pcListingQuery.data.game.system?.name}
                </p>
                <p>
                  <strong>CPU:</strong> {pcListingQuery.data.cpu.brand.name}{' '}
                  {pcListingQuery.data.cpu.modelName}
                </p>
                <p>
                  <strong>GPU:</strong>{' '}
                  {pcListingQuery.data.gpu
                    ? `${pcListingQuery.data.gpu.brand.name} ${pcListingQuery.data.gpu.modelName}`
                    : 'Integrated Graphics'}
                </p>
                <p>
                  <strong>Emulator:</strong> {pcListingQuery.data.emulator.name}
                </p>
              </div>
            </div>

            <PerformanceSelector
              control={control}
              name="performanceId"
              performanceScalesData={performanceScalesQuery.data}
              errorMessage={formState.errors.performanceId?.message}
            />

            {/* Memory Size */}
            <div>
              <label
                htmlFor="edit-pc-memory"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
              >
                Memory Size (GB) *
              </label>
              <Controller
                name="memorySize"
                control={control}
                render={({ field }) => (
                  <Input
                    id="edit-pc-memory"
                    type="number"
                    min="1"
                    max="256"
                    {...field}
                    className="w-full"
                    placeholder="Enter memory size in GB"
                  />
                )}
              />
              {formState.errors.memorySize && (
                <p className="mt-1 text-sm text-red-600 dark:text-red-400">
                  {formState.errors.memorySize.message}
                </p>
              )}
            </div>

            {/* Operating System */}
            <div>
              <label
                htmlFor="edit-pc-os"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
              >
                Operating System *
              </label>
              <Controller
                name="os"
                control={control}
                render={({ field }) => (
                  <Select
                    id="edit-pc-os"
                    label="Operating System"
                    hideLabel
                    options={PC_OS_OPTIONS}
                    value={field.value}
                    onChange={field.onChange}
                  />
                )}
              />
              {formState.errors.os && (
                <p className="mt-1 text-sm text-red-600 dark:text-red-400">
                  {formState.errors.os.message}
                </p>
              )}
            </div>

            {/* OS Version */}
            <div>
              <label
                htmlFor="edit-pc-os-version"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
              >
                OS Version *
              </label>
              <Controller
                name="osVersion"
                control={control}
                render={({ field }) => (
                  <Input
                    id="edit-pc-os-version"
                    {...field}
                    className="w-full"
                    placeholder="e.g., Windows 11 22H2, Ubuntu 22.04, macOS 13.0"
                  />
                )}
              />
              {formState.errors.osVersion && (
                <p className="mt-1 text-sm text-red-600 dark:text-red-400">
                  {formState.errors.osVersion.message}
                </p>
              )}
            </div>

            {/* Custom Fields */}
            {pcListingQuery.data.emulator.customFieldDefinitions &&
              pcListingQuery.data.emulator.customFieldDefinitions.length > 0 && (
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                    Emulator Settings
                  </h3>
                  <div className="space-y-4">
                    {pcListingQuery.data.emulator.customFieldDefinitions.map((fieldDef, index) =>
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

            {/* Notes */}
            <div>
              <Controller
                name="notes"
                control={control}
                render={({ field }) => (
                  <MarkdownEditor
                    {...field}
                    placeholder="Describe how the game runs..."
                    rows={4}
                    label="Notes (Optional)"
                    maxLength={5000}
                    id="notes"
                    error={formState.errors.notes?.message}
                  />
                )}
              />
            </div>

            {/* Form Validation Summary */}
            <FormValidationSummary errors={formState.errors} />

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={props.onClose}
                disabled={updateMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                isLoading={updateMutation.isPending}
                disabled={updateMutation.isPending}
              >
                Save changes
              </Button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  )
}

export default EditPcListingModal
