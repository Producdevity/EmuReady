'use client'

import { useState } from 'react'
import { getFieldTypeDisplayName } from '@/app/admin/emulators/[emulatorId]/custom-fields/utils/getFieldTypeDisplayName'
import { Button, Checkbox, LoadingSpinner, Modal } from '@/components/ui'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { type Nullable } from '@/types/utils'

interface ApplyResultState {
  success: boolean
  message: string
  details?: {
    createdFields: number
    skippedFields: number
    templateNames: string[]
  }
}
interface Props {
  emulatorId: string
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
}

export default function ApplyTemplatesModal(props: Props) {
  const [selectedTemplateIds, setSelectedTemplateIds] = useState<string[]>([])
  const [applyResult, setApplyResult] = useState<Nullable<ApplyResultState>>(null)

  const customFieldTemplatesQuery = api.customFieldTemplates.get.useQuery()

  const applyTemplatesMutation = api.customFieldTemplates.applyToEmulator.useMutation({
    onSuccess: (result) => {
      setApplyResult({
        success: true,
        message: `Successfully applied ${result.createdFields} field${result.createdFields !== 1 ? 's' : ''} from ${result.templateNames.join(', ')}`,
        details: result,
      })
      if (result.createdFields > 0) props.onSuccess()
    },
    onError: (error) => {
      setApplyResult({
        success: false,
        message: error.message,
      })
    },
  })

  function handleTemplateToggle(templateId: string) {
    setSelectedTemplateIds((prev) =>
      prev.includes(templateId) ? prev.filter((id) => id !== templateId) : [...prev, templateId],
    )
  }

  function handleApplyTemplates() {
    if (selectedTemplateIds.length === 0) return

    setApplyResult(null)
    applyTemplatesMutation.mutate({
      emulatorId: props.emulatorId,
      templateIds: selectedTemplateIds,
    })
  }

  function handleClose() {
    setSelectedTemplateIds([])
    setApplyResult(null)
    props.onClose()
  }

  return (
    <Modal
      isOpen={props.isOpen}
      onClose={handleClose}
      title="Apply Field Templates"
      closeOnBackdropClick={false}
      closeOnEscape={false}
      size="lg"
    >
      <div className="space-y-6">
        {applyResult && (
          <div
            className={cn(
              'p-4 rounded-lg',
              applyResult.success
                ? 'bg-green-50 dark:bg-green-900/20 text-green-800 dark:text-green-200'
                : 'bg-red-50 dark:bg-red-900/20 text-red-800 dark:text-red-200',
            )}
          >
            <p className="font-medium">{applyResult.message}</p>
            {applyResult.details && applyResult.details.skippedFields > 0 && (
              <p className="text-sm mt-2">
                {applyResult.details.skippedFields} field
                {applyResult.details.skippedFields !== 1 ? 's' : ''} skipped (already exist)
              </p>
            )}
          </div>
        )}

        {customFieldTemplatesQuery.isLoading ? (
          <LoadingSpinner text="Loading templates..." />
        ) : !customFieldTemplatesQuery.data || customFieldTemplatesQuery.data.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-gray-500 dark:text-gray-400">No custom field templates available.</p>
            <p className="text-sm text-gray-400 dark:text-gray-500 mt-2">
              Create templates first in the Custom Field Templates section.
            </p>
          </div>
        ) : (
          <>
            <div>
              <h3 className="text-lg font-medium mb-4">Select Templates to Apply</h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                Choose one or more templates to add their fields to this emulator. Fields that
                already exist will be skipped.
              </p>
            </div>

            <div className="space-y-3 max-h-96 overflow-y-auto">
              {customFieldTemplatesQuery.data.map((template) => (
                <Checkbox
                  key={template.id}
                  checked={selectedTemplateIds.includes(template.id)}
                  onChange={() => handleTemplateToggle(template.id)}
                  className="flex items-start gap-3 rounded-lg border border-gray-200 p-4 transition-colors hover:border-gray-300 has-checked:border-blue-500 has-checked:bg-blue-50 dark:border-gray-700 dark:hover:border-gray-600 dark:has-checked:bg-blue-900/20"
                  label={
                    <span className="flex-1 space-y-2">
                      <span className="block text-base font-medium">{template.name}</span>
                      {template.description && (
                        <span className="block text-gray-600 dark:text-gray-400">
                          {template.description}
                        </span>
                      )}
                      <span className="block text-xs text-gray-500 dark:text-gray-400">
                        Fields ({template.fields.length}):
                      </span>
                      <span className="flex flex-wrap gap-1">
                        {template.fields.map((field) => (
                          <span
                            key={field.name}
                            className="inline-flex items-center rounded bg-gray-100 px-2 py-1 text-xs text-gray-700 dark:bg-gray-700 dark:text-gray-300"
                          >
                            {field.label}
                            <span className="ml-1 text-gray-500 dark:text-gray-400">
                              ({getFieldTypeDisplayName(field.type)})
                            </span>
                            {field.isRequired && <span className="ml-1 text-red-500">*</span>}
                          </span>
                        ))}
                      </span>
                    </span>
                  }
                />
              ))}
            </div>
          </>
        )}

        <div className="flex justify-end space-x-3 pt-4 border-t">
          <Button variant="ghost" onClick={handleClose} disabled={applyTemplatesMutation.isPending}>
            {applyResult?.success ? 'Close' : 'Cancel'}
          </Button>
          {!applyResult?.success && (
            <Button
              onClick={handleApplyTemplates}
              disabled={selectedTemplateIds.length === 0 || applyTemplatesMutation.isPending}
            >
              Apply Selected Templates
            </Button>
          )}
        </div>
      </div>
    </Modal>
  )
}
