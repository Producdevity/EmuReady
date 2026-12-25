import { ChevronDown } from 'lucide-react'
import { buttonVariants } from '@/components/ui/Button'
import { cn } from '@/lib/utils'

interface Option<TValue extends string> {
  value: TValue
  label: string
}

interface Props<TValue extends string> {
  options: readonly Option<TValue>[]
  value: NoInfer<TValue>
  onChange: (value: TValue) => void
  /** Writes "Sort by" in front of the choice. */
  hasPrefix?: boolean
  className?: string
}

/** A button that opens the list of the browser, so it works the same on every device. */
export function SortSelect<TValue extends string>(props: Props<TValue>) {
  const selected = props.options.find((option) => option.value === props.value)

  return (
    <span
      className={cn(
        buttonVariants({ variant: 'secondary' }),
        'relative gap-2 has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-accent',
        props.className,
      )}
    >
      {props.hasPrefix && <span className="font-normal text-soft">Sort by</span>}
      <span aria-hidden className="truncate">
        {selected?.label}
      </span>
      <ChevronDown aria-hidden className="size-4.5" />
      <select
        aria-label="Sort by"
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
