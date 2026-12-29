import { ChevronDown } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { StableLabel } from '@/components/ui/StableLabel'
import { type SelectChoice } from './combobox/ChoiceList'
import { ChoicePicker } from './combobox/ChoicePicker'

interface Props<TValue extends string> {
  options: readonly SelectChoice<TValue>[]
  value: NoInfer<TValue>
  onChange: (value: TValue) => void
  /** Writes "Sort by" in front of the choice. */
  hasPrefix?: boolean
  className?: string
}

export function SortSelect<TValue extends string>(props: Props<TValue>) {
  const selected = props.options.find((option) => option.value === props.value)

  return (
    <ChoicePicker
      label="Sort by"
      options={props.options}
      value={props.value}
      onChange={props.onChange}
      renderTrigger={(trigger) => (
        <Button {...trigger} variant="secondary" aria-label="Sort by" className={props.className}>
          {props.hasPrefix && <span className="font-normal text-soft">Sort by</span>}
          <StableLabel
            label={selected?.label ?? ''}
            labels={props.options.map((option) => option.label)}
          />
          <ChevronDown aria-hidden className="size-4.5" />
        </Button>
      )}
    />
  )
}
