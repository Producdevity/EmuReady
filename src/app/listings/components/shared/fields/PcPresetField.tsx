'use client'

import { Field, SegmentedControl, Select } from '@/components/ui'

const NO_PRESET = { value: '', label: 'No preset' }
const MOST_SEGMENTS = 4

interface Props {
  presets: readonly { id: string; name: string }[]
  selectedId: string | undefined
  onChange: (presetId: string) => void
}

export function PcPresetField(props: Props) {
  const choices = {
    label: 'PC preset',
    options: [...props.presets.map(({ id, name }) => ({ value: id, label: name })), NO_PRESET],
    value: props.selectedId ?? NO_PRESET.value,
    onChange: props.onChange,
  }
  const hasSegments = choices.options.length <= MOST_SEGMENTS

  return (
    <Field id="pc-preset" label="PC preset" isGroup={hasSegments} className="sm:col-span-2">
      {hasSegments ? (
        <SegmentedControl {...choices} id="pc-preset" />
      ) : (
        <Select {...choices} id="pc-preset" hideLabel />
      )}
    </Field>
  )
}
