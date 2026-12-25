import { useState } from 'react'
import { FormDialog } from '@/components/admin'
import { Checkbox, EmptyState, ListSkeleton } from '@/components/ui'
import { CUSTOM_FIELD_TYPE_LABELS } from '@/features/emulators/shared/custom-field-types'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { formatCountLabel } from '@/utils/text'
import { type CustomFieldType } from '@orm'

/** The server takes no more in one go. */
const MAX_TEMPLATES = 10

interface Props {
  emulatorId: string
  /** The internal names the emulator has. */
  usedNames: ReadonlySet<string>
  onClose: () => void
}

function describeField(field: { label: string; type: CustomFieldType; isRequired: boolean }) {
  const type = CUSTOM_FIELD_TYPE_LABELS[field.type]
  return `${field.label} (${field.isRequired ? `${type}, required` : type})`
}

export function UseTemplatesDialog(props: Props) {
  const { emulatorId, usedNames } = props
  const [chosenIds, setChosenIds] = useState<string[]>([])
  const utils = api.useUtils()
  const templates = api.customFieldTemplates.get.useQuery()
  const applyTemplates = api.customFieldTemplates.applyToEmulator.useMutation({
    onSuccess: async (result) => {
      toast.success(
        [
          `${formatCountLabel('setting', result.createdFields)} added`,
          ...(result.skippedFields > 0 ? [`${result.skippedFields} skipped`] : []),
        ].join(', '),
      )
      await Promise.all([
        utils.customFieldDefinitions.getByEmulator.invalidate({ emulatorId }),
        utils.customFieldCategories.getByEmulator.invalidate({ emulatorId }),
      ])
      props.onClose()
    },
  })
  const newSettings = (templates.data ?? [])
    .filter((template) => chosenIds.includes(template.id))
    .flatMap((template) => template.fields)
    .filter((field) => !usedNames.has(field.name))

  return (
    <FormDialog
      title="Use templates"
      submitLabel={
        chosenIds.length > 0
          ? `Add ${formatCountLabel('setting', newSettings.length)}`
          : 'Add settings'
      }
      isSaving={applyTemplates.isPending}
      isSubmitDisabled={newSettings.length === 0}
      error={applyTemplates.error?.message ?? templates.error?.message}
      onClose={props.onClose}
      onSubmit={() => applyTemplates.mutate({ emulatorId, templateIds: chosenIds })}
    >
      {templates.data ? (
        templates.data.length > 0 ? (
          <ul className="divide-y">
            {templates.data.map((template) => {
              const isChosen = chosenIds.includes(template.id)
              return (
                <li key={template.id}>
                  <Checkbox
                    className="flex min-h-14 gap-3.5 py-2.5"
                    checked={isChosen}
                    disabled={!isChosen && chosenIds.length >= MAX_TEMPLATES}
                    onChange={() =>
                      setChosenIds((current) =>
                        isChosen
                          ? current.filter((id) => id !== template.id)
                          : [...current, template.id],
                      )
                    }
                    label={
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold wrap-anywhere">{template.name}</span>
                        {template.description && (
                          <span className="block text-sm wrap-anywhere">
                            {template.description}
                          </span>
                        )}
                        <span className="block text-sm wrap-anywhere text-soft">
                          {template.fields.map(describeField).join(', ')}
                        </span>
                      </span>
                    }
                  />
                </li>
              )
            })}
          </ul>
        ) : (
          <EmptyState title="No templates yet" detail="Add one under Field templates." />
        )
      ) : (
        !templates.error && <ListSkeleton rows={3} />
      )}
      <p className="text-soft">Settings with the same internal name are skipped.</p>
    </FormDialog>
  )
}
