import { ChevronDown } from 'lucide-react'
import { buttonVariants } from '@/components/ui/Button'
import { cn } from '@/lib/utils'
import { type SelectChoice } from './Select'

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
    <span
      className={cn(
        buttonVariants({ variant: 'secondary' }),
        'relative min-w-0 max-w-full justify-start gap-2 px-4 has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-accent',
        props.className,
      )}
    >
      <span aria-hidden className="font-normal text-soft">
        {props.label}
      </span>
      <span aria-hidden className="min-w-0 flex-1 truncate text-left">
        {selected?.label}
      </span>
      <ChevronDown aria-hidden className="size-4.5" />
      <select
        aria-label={props.label}
        value={props.value}
        onChange={(event) => {
          const option = props.options.find(({ value }) => value === event.target.value)
          if (option) props.onChange(option.value)
        }}
        className="absolute inset-0 size-full cursor-pointer opacity-0 [&>option]:bg-surface [&>option]:text-ink"
      >
        {props.options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </span>
  )
}
