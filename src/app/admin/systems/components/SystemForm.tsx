import { CatalogForm, type CatalogFormControl, useDraft } from '@/app/admin/components/catalog'
import { FormField, Input } from '@/components/ui'
import { api } from '@/lib/api'
import { type RouterOutput } from '@/types/trpc'

interface Props {
  control: CatalogFormControl<RouterOutput['systems']['get'][number]>
}

export function SystemForm(props: Props) {
  const { entry } = props.control
  const create = api.systems.create.useMutation()
  const update = api.systems.update.useMutation()
  const { draft, change, errors, check } = useDraft(
    { name: entry?.name ?? '', key: entry?.key ?? '' },
    (fields) => ({ name: fields.name.trim() ? undefined : 'Enter a name' }),
  )

  async function save() {
    const system = { name: draft.name.trim(), key: draft.key.trim() || null }
    if (!entry) return (await create.mutateAsync(system)).id
    await update.mutateAsync({ id: entry.id, ...system })
    return entry.id
  }

  return (
    <CatalogForm
      noun="system"
      control={props.control}
      draft={draft}
      check={check}
      save={save}
      note="A system with games cannot be deleted."
    >
      <FormField label="Name" error={errors.name} isRequired>
        {(field) => (
          <Input
            {...field}
            value={draft.name}
            onChange={(event) => change({ name: event.target.value })}
            placeholder="For example Nintendo Switch"
          />
        )}
      </FormField>
      <FormField
        label="Key, optional"
        hint="Used by the API and to find the system at IGDB, TheGamesDB and RAWG. Lower case letters and _"
      >
        {(field) => (
          <Input
            {...field}
            value={draft.key}
            onChange={(event) => change({ key: event.target.value })}
            placeholder="nintendo_switch"
          />
        )}
      </FormField>
    </CatalogForm>
  )
}
