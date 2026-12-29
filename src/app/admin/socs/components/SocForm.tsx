import { useId } from 'react'
import {
  CatalogForm,
  type CatalogFormControl,
  SuggestionLinks,
  useDraft,
} from '@/app/admin/components/catalog'
import { Field, FormField, getFieldControlProps, Input, SegmentedControl } from '@/components/ui'
import { api } from '@/lib/api'
import { SoCArchitectureSchema } from '@/schemas/soc'
import { type RouterOutput } from '@/types/trpc'
import { SocDevices } from './SocDevices'

const NAMES = ['Snapdragon', 'Exynos', 'Dimensity', 'Helio']
const MAKERS = ['Qualcomm', 'MediaTek', 'Samsung', 'Apple', 'AMD', 'NVIDIA', 'Unisoc', 'Rockchip']
const PROCESSES = ['3nm', '4nm', '5nm', '6nm', '7nm', '10nm', '12nm', '14nm']
const GRAPHICS = ['Adreno', 'Mali']
const MAX_CORES = 64

const ARCHITECTURES = [
  { value: '', label: 'Unknown' },
  ...SoCArchitectureSchema.options.map((value) => ({ value, label: value })),
]

interface Props {
  control: CatalogFormControl<RouterOutput['socs']['get']['socs'][number]>
}

function isCoreCount(text: string) {
  const count = Number(text)
  return Number.isInteger(count) && count >= 1 && count <= MAX_CORES
}

export function SocForm(props: Props) {
  const { entry } = props.control
  const architectureId = useId()
  const create = api.socs.create.useMutation()
  const update = api.socs.update.useMutation()
  const { draft, change, errors, check } = useDraft(
    {
      name: entry?.name ?? '',
      manufacturer: entry?.manufacturer ?? '',
      architecture: entry?.architecture ?? '',
      processNode: entry?.processNode ?? '',
      cpuCores: entry?.cpuCores?.toString() ?? '',
      gpuModel: entry?.gpuModel ?? '',
    },
    (fields) => ({
      name: fields.name.trim() ? undefined : 'Enter a name',
      manufacturer: fields.manufacturer.trim() ? undefined : 'Enter a maker',
      architecture: ARCHITECTURES.some(({ value }) => value === fields.architecture)
        ? undefined
        : `Choose an architecture. The chip now has ${fields.architecture}.`,
      cpuCores:
        !fields.cpuCores || isCoreCount(fields.cpuCores)
          ? undefined
          : `Enter a number from 1 to ${MAX_CORES}`,
    }),
  )

  async function save() {
    const soc = {
      name: draft.name.trim(),
      manufacturer: draft.manufacturer.trim(),
      architecture: SoCArchitectureSchema.safeParse(draft.architecture).data ?? null,
      processNode: draft.processNode.trim() || null,
      cpuCores: draft.cpuCores ? Number(draft.cpuCores) : null,
      gpuModel: draft.gpuModel.trim() || null,
    }
    if (!entry) return (await create.mutateAsync(soc)).id
    await update.mutateAsync({ id: entry.id, ...soc })
    return entry.id
  }

  return (
    <CatalogForm
      noun="chip"
      control={props.control}
      draft={draft}
      check={check}
      save={save}
      note="A chip with devices cannot be deleted."
      aside={entry && <SocDevices socId={entry.id} count={entry._count.devices} />}
    >
      <div>
        <FormField label="Name" error={errors.name} isRequired>
          {(field) => (
            <Input
              {...field}
              value={draft.name}
              maxLength={255}
              onChange={(event) => change({ name: event.target.value })}
              placeholder="For example Snapdragon 8 Gen 2"
            />
          )}
        </FormField>
        <SuggestionLinks
          label="Common names"
          suggestions={NAMES}
          onPick={(name) => change({ name: `${name} ` })}
        />
      </div>
      <div>
        <FormField label="Maker" error={errors.manufacturer} isRequired>
          {(field) => (
            <Input
              {...field}
              value={draft.manufacturer}
              maxLength={255}
              onChange={(event) => change({ manufacturer: event.target.value })}
              placeholder="For example Qualcomm"
            />
          )}
        </FormField>
        <SuggestionLinks
          label="Common makers"
          suggestions={MAKERS}
          onPick={(manufacturer) => change({ manufacturer })}
        />
      </div>
      <Field id={architectureId} label="Architecture" error={errors.architecture} isGroup>
        <SegmentedControl
          {...getFieldControlProps({ id: architectureId, error: errors.architecture })}
          label="Architecture"
          options={ARCHITECTURES}
          value={draft.architecture}
          onChange={(architecture) => change({ architecture })}
        />
      </Field>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div>
          <FormField label="Process">
            {(field) => (
              <Input
                {...field}
                value={draft.processNode}
                maxLength={10}
                onChange={(event) => change({ processNode: event.target.value })}
                placeholder="4nm"
              />
            )}
          </FormField>
          <SuggestionLinks
            label="Common processes"
            suggestions={PROCESSES}
            onPick={(processNode) => change({ processNode })}
          />
        </div>
        <FormField label="CPU cores" error={errors.cpuCores}>
          {(field) => (
            <Input
              {...field}
              inputMode="numeric"
              value={draft.cpuCores}
              onChange={(event) => change({ cpuCores: event.target.value.trim() })}
              placeholder="8"
            />
          )}
        </FormField>
      </div>
      <div>
        <FormField label="Graphics">
          {(field) => (
            <Input
              {...field}
              value={draft.gpuModel}
              maxLength={255}
              onChange={(event) => change({ gpuModel: event.target.value })}
              placeholder="For example Adreno 740"
            />
          )}
        </FormField>
        <SuggestionLinks
          label="Common graphics"
          suggestions={GRAPHICS}
          onPick={(gpuModel) => change({ gpuModel: `${gpuModel} ` })}
        />
      </div>
    </CatalogForm>
  )
}
