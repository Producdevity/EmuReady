import { Copy } from 'lucide-react'
import { useState } from 'react'
import { CatalogForm, type CatalogFormControl } from '@/app/admin/components/catalog'
import { Button, FormField, Input } from '@/components/ui'
import { getSettingErrors } from '@/features/emulators/custom-field-definitions/client/admin/setting-draft'
import {
  CreateCustomFieldTemplateSchema,
  TEMPLATE_NAME_MAX_LENGTH,
} from '@/features/emulators/custom-field-templates/shared/template.schemas'
import { api } from '@/lib/api'
import { runWithToast } from '@/utils/runWithToast'
import { createTemplateDraft, readTemplateDraft, type Template } from './template-draft'
import { TemplateSettings } from './TemplateSettings'

interface Props {
  control: CatalogFormControl<Template>
}

export function TemplateForm(props: Props) {
  const { entry } = props.control
  const utils = api.useUtils()
  const createTemplate = api.customFieldTemplates.create.useMutation()
  const updateTemplate = api.customFieldTemplates.update.useMutation()
  const copyTemplate = api.customFieldTemplates.duplicate.useMutation()
  const [draft, setDraft] = useState(() => createTemplateDraft(entry))
  const [isChecked, setIsChecked] = useState(false)
  const parsed = CreateCustomFieldTemplateSchema.safeParse(readTemplateDraft(draft))
  const errors = isChecked ? getSettingErrors(parsed.error) : {}

  async function save() {
    const template = CreateCustomFieldTemplateSchema.parse(parsed.data)
    if (entry) {
      await updateTemplate.mutateAsync({ id: entry.id, ...template })
      return entry.id
    }
    await createTemplate.mutateAsync(template)
    const templates = await utils.customFieldTemplates.get.fetch(undefined, { staleTime: 0 })
    return templates.find((item) => item.name === template.name)?.id ?? ''
  }

  async function copy(template: Template) {
    await runWithToast(async () => {
      await copyTemplate.mutateAsync({ id: template.id })
      await utils.customFieldTemplates.invalidate()
      return `Copy of ${template.name} added`
    }, 'Failed to copy the template')
  }

  return (
    <CatalogForm
      noun="template"
      control={props.control}
      draft={draft}
      check={() => {
        setIsChecked(true)
        return parsed.success
      }}
      save={save}
      note="A change does not affect emulators that already use the template."
      aside={
        entry && (
          <Button
            variant="secondary"
            icon={Copy}
            className="mt-4"
            isLoading={copyTemplate.isPending}
            onClick={() => void copy(entry)}
          >
            Copy template
          </Button>
        )
      }
    >
      <FormField label="Name" error={errors.name} isRequired>
        {(field) => (
          <Input
            {...field}
            value={draft.name}
            maxLength={TEMPLATE_NAME_MAX_LENGTH}
            onChange={({ target }) => setDraft((current) => ({ ...current, name: target.value }))}
            placeholder="For example Switch graphics"
          />
        )}
      </FormField>
      <FormField label="Meaning, optional" error={errors.description}>
        {(field) => (
          <Input
            {...field}
            value={draft.description}
            maxLength={500}
            onChange={({ target }) =>
              setDraft((current) => ({ ...current, description: target.value }))
            }
          />
        )}
      </FormField>
      <TemplateSettings
        settings={draft.settings}
        errors={errors}
        onChange={(update) =>
          setDraft((current) => ({ ...current, settings: update(current.settings) }))
        }
      />
    </CatalogForm>
  )
}
