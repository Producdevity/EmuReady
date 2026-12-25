import {
  CatalogForm,
  type CatalogFormControl,
  useBrandOptions,
  useDraft,
} from '@/app/admin/components/catalog'
import { Autocomplete, FormField, Input } from '@/components/ui'
import { api } from '@/lib/api'
import { type RouterOutput } from '@/types/trpc'
import { formatCountLabel } from '@/utils/text'
import { PROCESSOR_KINDS, type ProcessorKind } from './processor-kinds'

interface Props {
  kind: ProcessorKind
  control: CatalogFormControl<
    RouterOutput['cpus']['get']['cpus'][number] | RouterOutput['gpus']['get']['gpus'][number]
  >
}

export function ProcessorForm(props: Props) {
  const { entry } = props.control
  const { noun, example } = PROCESSOR_KINDS[props.kind]
  const isCpu = props.kind === 'cpu'
  const createCpu = api.cpus.create.useMutation()
  const createGpu = api.gpus.create.useMutation()
  const updateCpu = api.cpus.update.useMutation()
  const updateGpu = api.gpus.update.useMutation()
  const brands = useBrandOptions()
  const { draft, change, errors, check } = useDraft(
    { brandId: entry?.brand.id ?? '', modelName: entry?.modelName ?? '' },
    (fields) => ({
      brandId: fields.brandId ? undefined : 'Choose a brand',
      modelName: fields.modelName.trim() ? undefined : 'Enter a model',
    }),
  )

  async function save() {
    const saved = entry
      ? await (isCpu ? updateCpu : updateGpu).mutateAsync({ id: entry.id, ...draft })
      : await (isCpu ? createCpu : createGpu).mutateAsync(draft)
    return saved.id
  }

  return (
    <CatalogForm
      noun={noun}
      control={props.control}
      draft={draft}
      check={check}
      save={save}
      note={
        entry &&
        `${formatCountLabel('PC Report', entry.pcListingCount)} for this ${noun}. A ${noun} with reports cannot be deleted.`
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
            placeholder={`For example ${example}`}
          />
        )}
      </FormField>
    </CatalogForm>
  )
}
