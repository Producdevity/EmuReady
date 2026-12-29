import {
  CatalogForm,
  type CatalogFormControl,
  useBrandOptions,
  useDraft,
} from '@/app/admin/components/catalog'
import { Autocomplete, FormField, Input } from '@/components/ui'
import { toSocOption, useSocOptions } from '@/features/hardware/soc/client/hooks/useSocOptions'
import { api } from '@/lib/api'
import { type RouterOutput } from '@/types/trpc'
import { formatCountLabel } from '@/utils/text'

interface Props {
  control: CatalogFormControl<RouterOutput['devices']['get']['devices'][number]>
}

export function DeviceForm(props: Props) {
  const { entry } = props.control
  const create = api.devices.create.useMutation()
  const update = api.devices.update.useMutation()
  const brands = useBrandOptions()
  const socOptions = useSocOptions()
  const { draft, change, errors, check } = useDraft(
    {
      brandId: entry?.brandId ?? '',
      modelName: entry?.modelName ?? '',
      socId: entry?.socId ?? null,
    },
    (fields) => ({
      brandId: fields.brandId ? undefined : 'Choose a brand',
      modelName: fields.modelName.trim() ? undefined : 'Enter a model',
    }),
  )

  async function save() {
    const device = { ...draft, modelName: draft.modelName.trim() }
    if (!entry) return (await create.mutateAsync(device)).id
    await update.mutateAsync({ id: entry.id, ...device })
    return entry.id
  }

  return (
    <CatalogForm
      noun="device"
      control={props.control}
      draft={draft}
      check={check}
      save={save}
      note={
        entry &&
        `${formatCountLabel('report', entry._count.listings)} for this device. A device with reports cannot be deleted.`
      }
    >
      <FormField label="Brand" error={errors.brandId} isRequired>
        {(field) => (
          <Autocomplete
            {...field}
            aria-label="Brand"
            value={draft.brandId}
            onChange={(brandId) => change({ brandId: brandId ?? '' })}
            options={brands}
            placeholder="Choose a brand"
            searchPlaceholder="Search brands"
          />
        )}
      </FormField>
      <FormField label="Model" error={errors.modelName} isRequired>
        {(field) => (
          <Input
            {...field}
            value={draft.modelName}
            onChange={(event) => change({ modelName: event.target.value })}
            placeholder="For example Odin 2 Max"
          />
        )}
      </FormField>
      <FormField label="Chip, optional">
        {(field) => (
          <Autocomplete
            {...field}
            aria-label="Chip, optional"
            value={draft.socId}
            onChange={(socId) => change({ socId })}
            options={socOptions}
            selectedOption={entry?.soc && toSocOption(entry.soc)}
            placeholder="Choose a chip"
            searchPlaceholder="Search chips"
          />
        )}
      </FormField>
    </CatalogForm>
  )
}
