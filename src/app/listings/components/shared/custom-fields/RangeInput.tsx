import { type ComponentProps, useState } from 'react'
import { Input } from '@/components/ui'
import { SliderControl } from '@/components/ui/form/slider/SliderControl'
import { toNearestStep } from '@/utils/nearest-step'

interface Props extends Pick<
  ComponentProps<'input'>,
  'ref' | 'id' | 'onBlur' | 'aria-required' | 'aria-invalid' | 'aria-describedby'
> {
  label: string
  value: number | null
  onChange: (value: number | null) => void
  min: number
  max: number
  decimals: number
}

export function RangeInput(props: Props) {
  const { label, value, onChange, onBlur, min, max, decimals, ...inputProps } = props

  // A half-typed number such as the "1" of "150" can be outside the limits.
  const [draft, setDraft] = useState<string | null>(null)
  const step = 10 ** -decimals

  function handleType(text: string) {
    setDraft(text)
    const typed = parseFloat(text)
    if (typed >= min && typed <= max) onChange(toNearestStep(typed, { min, max, step }))
  }

  function handleLeave() {
    if (draft === null) return
    const typed = parseFloat(draft)
    if (!Number.isNaN(typed)) onChange(toNearestStep(typed, { min, max, step }))
    else if (!inputProps['aria-required']) onChange(null)
    setDraft(null)
  }

  return (
    <div className="flex items-center gap-4">
      <SliderControl
        values={[value]}
        min={min}
        max={max}
        step={step}
        isFilled
        onChange={([next]) => onChange(next)}
        inputs={[
          {
            'aria-label': `${label} slider`,
            'aria-valuetext': value === null ? 'Not set' : undefined,
          },
        ]}
        className="min-w-0 flex-1"
      />
      <Input
        {...inputProps}
        type="number"
        inputMode={decimals > 0 ? 'decimal' : undefined}
        min={min}
        max={max}
        step={step}
        value={draft ?? value ?? ''}
        placeholder="Not set"
        onChange={(event) => handleType(event.target.value)}
        onBlur={(event) => {
          handleLeave()
          onBlur?.(event)
        }}
        className="w-24 shrink-0"
      />
    </div>
  )
}
