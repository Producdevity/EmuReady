import { CatalogForm, type CatalogFormControl, useDraft } from '@/app/admin/components/catalog'
import { type RatingEntry } from '@/app/admin/performance/performance-scale'
import { FormField, Input, TextArea } from '@/components/ui'
import { api } from '@/lib/api'

interface Props {
  control: CatalogFormControl<RatingEntry>
}

export function RatingForm(props: Props) {
  const { entry } = props.control
  const create = api.performanceScales.create.useMutation()
  const update = api.performanceScales.update.useMutation()
  const { draft, change, errors, check } = useDraft(
    {
      label: entry?.label ?? '',
      rank: entry?.rank.toString() ?? '',
      description: entry?.description ?? '',
    },
    (fields) => {
      const rank = Number(fields.rank)
      return {
        label: fields.label.trim() ? undefined : 'Enter a name',
        rank: Number.isInteger(rank) && rank >= 1 ? undefined : 'Enter a whole number from 1',
      }
    },
  )

  async function save() {
    const rating = {
      label: draft.label.trim(),
      rank: Number(draft.rank),
      description: draft.description.trim() || null,
    }
    if (!entry) return String((await create.mutateAsync(rating)).id)
    await update.mutateAsync({ id: entry.scaleId, ...rating })
    return entry.id
  }

  return (
    <CatalogForm
      noun="rating"
      control={props.control}
      draft={draft}
      check={check}
      save={save}
      note="The reports of a deleted rating move to another rating."
    >
      <FormField label="Name" error={errors.label} isRequired>
        {(field) => (
          <Input
            {...field}
            value={draft.label}
            onChange={(event) => change({ label: event.target.value })}
          />
        )}
      </FormField>
      <FormField label="Rank" hint="1 is the best rating" error={errors.rank} isRequired>
        {(field) => (
          <Input
            {...field}
            inputMode="numeric"
            value={draft.rank}
            onChange={(event) => change({ rank: event.target.value.trim() })}
          />
        )}
      </FormField>
      <FormField label="Meaning, optional">
        {(field) => (
          <TextArea
            {...field}
            rows={2}
            value={draft.description}
            onChange={(event) => change({ description: event.target.value })}
          />
        )}
      </FormField>
    </CatalogForm>
  )
}
