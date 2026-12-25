import { CatalogForm, type CatalogFormControl, useDraft } from '@/app/admin/components/catalog'
import { getUserName } from '@/app/admin/utils/user-name'
import { FormField, Input, LocalizedDate, SwitchField } from '@/components/ui'
import { api } from '@/lib/api'
import { CreateBadgeSchema } from '@/schemas/badge'
import { type RouterOutput } from '@/types/trpc'
import { BadgeDot } from './BadgeDot'
import { BadgeUsers } from './BadgeUsers'

const DEFAULT_COLOR = '#3B82F6'

interface Props {
  control: CatalogFormControl<RouterOutput['badges']['get']['badges'][number]>
}

export function BadgeForm(props: Props) {
  const { entry } = props.control
  const create = api.badges.create.useMutation()
  const update = api.badges.update.useMutation()
  const { draft, change, errors, check } = useDraft(
    {
      name: entry?.name ?? '',
      description: entry?.description ?? '',
      color: entry?.color ?? DEFAULT_COLOR,
      icon: entry?.icon ?? '',
      isActive: entry?.isActive ?? true,
    },
    (fields) => ({
      name: fields.name.trim() ? undefined : 'Enter a name',
      color: CreateBadgeSchema.shape.color.safeParse(fields.color).success
        ? undefined
        : 'Enter a color such as #2F49FF',
    }),
  )

  async function save() {
    const { isActive, ...badge } = {
      ...draft,
      name: draft.name.trim(),
      description: draft.description.trim(),
    }
    if (!entry) return (await create.mutateAsync(badge)).id
    await update.mutateAsync({ id: entry.id, isActive, ...badge })
    return entry.id
  }

  return (
    <CatalogForm
      noun="badge"
      control={props.control}
      draft={draft}
      check={check}
      save={save}
      note="A badge that users have cannot be deleted. Turn it off instead."
      aside={
        entry && (
          <>
            <p className="mt-2 text-sm text-soft">
              {entry.creator ? `Added by ${getUserName(entry.creator)}, ` : 'Added '}
              <LocalizedDate date={entry.createdAt} format="date" />
            </p>
            <BadgeUsers badgeId={entry.id} />
          </>
        )
      }
    >
      <FormField label="Name" error={errors.name} isRequired>
        {(field) => (
          <Input
            {...field}
            value={draft.name}
            onChange={(event) => change({ name: event.target.value })}
            placeholder="For example Beta tester"
            maxLength={50}
          />
        )}
      </FormField>
      <FormField label="Meaning" note="optional">
        {(field) => (
          <Input
            {...field}
            value={draft.description}
            onChange={(event) => change({ description: event.target.value })}
            placeholder="For example Tested beta versions"
            maxLength={200}
          />
        )}
      </FormField>
      <FormField label="Color" error={errors.color} isRequired>
        {(field) => (
          <div className="flex items-center gap-3">
            <Input
              type="color"
              aria-label="Pick a color"
              value={errors.color ? DEFAULT_COLOR : draft.color}
              onChange={(event) => change({ color: event.target.value.toUpperCase() })}
              className="w-16 shrink-0 cursor-pointer p-1.5"
            />
            <Input
              {...field}
              value={draft.color}
              onChange={(event) => change({ color: event.target.value })}
              placeholder="#2F49FF"
              maxLength={7}
            />
          </div>
        )}
      </FormField>
      <FormField
        label="Letter"
        note="optional"
        hint="Only the first letter is shown. Without one it is the first letter of the name."
      >
        {(field) => (
          <div className="flex items-center gap-3">
            <Input
              {...field}
              value={draft.icon}
              onChange={(event) => change({ icon: event.target.value })}
              maxLength={50}
            />
            <BadgeDot name={draft.name || '?'} color={draft.color} icon={draft.icon} />
          </div>
        )}
      </FormField>
      {entry && (
        <SwitchField
          label="Active"
          hint="Can be given to users"
          checked={draft.isActive}
          onChange={(isActive) => change({ isActive })}
        />
      )}
    </CatalogForm>
  )
}
