'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, type FormEvent } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { toast } from 'sonner'
import { FormValidationSummary, renderCustomField } from '@/app/listings/components/shared'
import { PerformanceSelector } from '@/app/listings/components/shared/selectors/PerformanceSelector'
import { initializeCustomFieldValues } from '@/app/listings/components/shared/utils/form-helpers'
import { Button, Modal, LoadingSpinner } from '@/components/ui'
import { ReportEditNotice } from '@/features/reports/edit/client/ReportEditNotice'
import { type ReportEditAccess } from '@/features/reports/edit/shared/report-edit.schemas'
import { api } from '@/lib/api'
import { MarkdownEditor } from '@/lib/dynamic-imports'
import { UpdateListingUserSchema } from '@/schemas/listing'
import type { z } from 'zod'

type UpdateListingFormData = z.infer<typeof UpdateListingUserSchema>

interface Props {
  isOpen: boolean
  onClose: () => void
  listingId: string
  access: ReportEditAccess
  onSuccess?: () => void
}

function EditListingModal(props: Props) {
  const listingQuery = api.listings.getForUserEdit.useQuery(
    { id: props.listingId },
    {
      enabled: props.isOpen,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
    },
  )

  const performanceScalesQuery = api.performanceScales.get.useQuery(undefined, {
    enabled: props.isOpen,
  })

  const updateMutation = api.listings.update.useMutation({
    onSuccess: () => {
      toast.success('Handheld Report updated')
      props.onClose()
      props.onSuccess?.()
    },
    onError: (error) => toast.error(error.message),
  })

  const { control, handleSubmit, formState, reset } = useForm<UpdateListingFormData>({
    resolver: zodResolver(UpdateListingUserSchema),
    mode: 'onSubmit',
    criteriaMode: 'all',
  })

  // Reset form when modal opens or listing data changes
  useEffect(() => {
    if (listingQuery.data && props.isOpen) {
      const defaultCustomFieldValues = initializeCustomFieldValues(
        listingQuery.data.customFieldValues,
        listingQuery.data.emulator.customFieldDefinitions,
      )

      reset({
        id: listingQuery.data.id,
        performanceId: listingQuery.data.performanceId,
        notes: listingQuery.data.notes || '',
        customFieldValues: defaultCustomFieldValues,
      })
    }
  }, [listingQuery.data, props.isOpen, reset])

  const onSubmit = (data: UpdateListingFormData) => {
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
      title="Edit Handheld Report"
      closeOnBackdropClick={false}
      closeOnEscape={false}
      isBusy={updateMutation.isPending}
      size="lg"
    >
      <div className="space-y-4">
        <ReportEditNotice access={props.access} />
        {listingQuery.isPending && (
          <div className="flex items-center justify-center py-8">
            <LoadingSpinner text="Loading Handheld Compatibility Report details..." />
          </div>
        )}

        {listingQuery.error && (
          <div className="text-center py-8">
            <p className="text-red-600 dark:text-red-400">
              Failed to load Handheld Compatibility Report details: {listingQuery.error.message}
            </p>
          </div>
        )}

        {listingQuery.data && (
          <form onSubmit={handleFormSubmit} className="space-y-6">
            {/* Game Info (read-only) */}
            <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4">
              <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Report details (read-only)
              </h3>
              <div className="space-y-1 text-sm text-gray-600 dark:text-gray-400">
                <p>
                  <strong>Game:</strong> {listingQuery.data.game.title}
                </p>
                <p>
                  <strong>System:</strong> {listingQuery.data.game.system.name}
                </p>
                <p>
                  <strong>Device:</strong> {listingQuery.data.device.brand.name}{' '}
                  {listingQuery.data.device.modelName}
                </p>
                <p>
                  <strong>Emulator:</strong> {listingQuery.data.emulator.name}
                </p>
              </div>
            </div>

            <PerformanceSelector
              control={control}
              name="performanceId"
              performanceScalesData={performanceScalesQuery.data}
              errorMessage={formState.errors.performanceId?.message}
            />

            {/* Custom Fields */}
            {listingQuery.data.emulator.customFieldDefinitions &&
              listingQuery.data.emulator.customFieldDefinitions.length > 0 && (
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                    Emulator Settings
                  </h3>
                  <div className="space-y-4">
                    {listingQuery.data.emulator.customFieldDefinitions.map((fieldDef, index) =>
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

export default EditListingModal
