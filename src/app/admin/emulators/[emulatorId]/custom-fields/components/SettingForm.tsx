import { useState } from 'react'
import { CatalogForm, type CatalogFormControl } from '@/app/admin/components/catalog'
import { FormField, Select } from '@/components/ui'
import {
  createSettingDraft,
  getSettingErrors,
  readSettingDraft,
} from '@/features/emulators/custom-field-definitions/client/admin/setting-draft'
import { SettingFields } from '@/features/emulators/custom-field-definitions/client/admin/SettingFields'
import {
  CustomFieldInputSchema,
  type CustomFieldOutput,
} from '@/features/emulators/custom-field-definitions/shared/definition.schemas'
import { api } from '@/lib/api'

interface Props {
  emulatorId: string
  control: CatalogFormControl<CustomFieldOutput>
  groups: { id: string; name: string }[]
  /** Where a new setting starts. */
  newGroupId: string | null
}

export function SettingForm(props: Props) {
  const { entry } = props.control
  const utils = api.useUtils()
  const createSetting = api.customFieldDefinitions.create.useMutation()
  const updateSetting = api.customFieldDefinitions.update.useMutation()
  const [draft, setDraft] = useState(() =>
    createSettingDraft(entry, (entry ? entry.categoryId : props.newGroupId) ?? ''),
  )
  const [isChecked, setIsChecked] = useState(false)
  const parsed = CustomFieldInputSchema.safeParse({
    ...readSettingDraft(draft),
    categoryId: draft.group || null,
  })

  async function save() {
    const setting = CustomFieldInputSchema.parse(parsed.data)
    if (entry) {
      await updateSetting.mutateAsync({ id: entry.id, ...setting })
      return entry.id
    }
    await createSetting.mutateAsync({ emulatorId: props.emulatorId, ...setting })
    const settings = await utils.customFieldDefinitions.getByEmulator.fetch(
      { emulatorId: props.emulatorId },
      { staleTime: 0 },
    )
    return settings.find((item) => item.name === setting.name)?.id ?? ''
  }

  return (
    <CatalogForm
      noun="setting"
      control={props.control}
      draft={draft}
      check={() => {
        setIsChecked(true)
        return parsed.success
      }}
      save={save}
      note="A setting used in reports cannot be deleted. Make it optional instead."
    >
      <SettingFields
        draft={draft}
        errors={isChecked ? getSettingErrors(parsed.error) : {}}
        onChange={(changes) => setDraft((current) => ({ ...current, ...changes }))}
        groupField={
          <FormField label="Group">
            {(field) => (
              <Select
                {...field}
                label="Group"
                hideLabel
                options={[
                  { value: '', label: 'No group' },
                  ...props.groups.map((group) => ({ value: group.id, label: group.name })),
                ]}
                value={draft.group}
                onChange={(group) => setDraft((current) => ({ ...current, group }))}
              />
            )}
          </FormField>
        }
      />
    </CatalogForm>
  )
}
