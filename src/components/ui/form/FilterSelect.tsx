import { type SelectChoice } from './combobox/ChoiceList'
import { ChoicePicker } from './combobox/ChoicePicker'
import { FilterButton } from './FilterButton'

interface Props<TValue extends string> {
  /** Stands in front of the choice, for example "Status All". */
  label: string
  options: readonly SelectChoice<TValue>[]
  value: NoInfer<TValue>
  onChange: (value: TValue) => void
  className?: string
}

/** A filter from a short, fixed list. Use `Autocomplete` for long lists or lists from the server. */
export function FilterSelect<TValue extends string>(props: Props<TValue>) {
  const selected = props.options.find((option) => option.value === props.value)

  return (
    <ChoicePicker
      label={props.label}
      options={props.options}
      value={props.value}
      onChange={props.onChange}
      renderTrigger={(trigger) => (
        <FilterButton
          {...trigger}
          label={props.label}
          text={selected?.label ?? ''}
          className={props.className}
        />
      )}
    />
  )
}
