import { CatalogForm, type CatalogFormControl, useDraft } from '@/app/admin/components/catalog'
import { FormField, Input } from '@/components/ui'
import { api } from '@/lib/api'
import { type RouterOutput } from '@/types/trpc'

interface Props {
  control: CatalogFormControl<RouterOutput['deviceBrands']['get'][number]>
}

export function BrandForm(props: Props) {
  const { entry } = props.control
  const create = api.deviceBrands.create.useMutation()
  const update = api.deviceBrands.update.useMutation()
  const { draft, change, errors, check } = useDraft({ name: entry?.name ?? '' }, (fields) => ({
    name: fields.name.trim() ? undefined : 'Enter a name',
  }))

  async function save() {
    const name = draft.name.trim()
    if (!entry) return (await create.mutateAsync({ name })).id
    await update.mutateAsync({ id: entry.id, name })
    return entry.id
  }

  return (
    <CatalogForm
      noun="brand"
      control={props.control}
      draft={draft}
      check={check}
      save={save}
      note="Used by devices, CPUs and GPUs. A brand in use cannot be deleted."
    >
      <FormField label="Name" error={errors.name} isRequired>
        {(field) => (
          <Input
            {...field}
            value={draft.name}
            onChange={(event) => change({ name: event.target.value })}
            placeholder="For example AYN"
          />
        )}
      </FormField>
    </CatalogForm>
  )
}
