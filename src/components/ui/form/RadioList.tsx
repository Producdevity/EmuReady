import { useId } from 'react'
import { cn } from '@/lib/utils'

interface RadioOption<TValue extends string> {
  value: TValue
  label: string
  hint?: string
  disabled?: boolean
}

interface Props<TValue extends string> {
  label: string
  options: readonly RadioOption<TValue>[]
  value: TValue
  onChange: (value: TValue) => void
}

/** Choices that need a line of explanation each. */
export function RadioList<TValue extends string>(props: Props<TValue>) {
  const name = useId()

  return (
    <div
      role="radiogroup"
      aria-label={props.label}
      className="inset-lines rounded-list bg-ground [--line-inset:1rem]"
    >
      {props.options.map((option) => (
        <label
          key={option.value}
          className={cn(
            'flex min-h-15 cursor-pointer items-center gap-3.5 px-4 py-2.5 has-disabled:cursor-not-allowed has-disabled:text-soft',
            'has-focus-visible:outline-3 has-focus-visible:-outline-offset-3 has-focus-visible:outline-accent',
          )}
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={props.value === option.value}
            disabled={option.disabled}
            onChange={() => props.onChange(option.value)}
            aria-describedby={option.hint ? `${name}-${option.value}` : undefined}
            aria-label={option.label}
            className="size-6 shrink-0 cursor-[inherit] appearance-none rounded-full border-[1.5px] border-control-edge bg-well shadow-sunken transition-colors checked:border-7 checked:border-fill checked:bg-on-fill checked:shadow-none disabled:border-soft/50 disabled:bg-ink/5 disabled:shadow-none"
          />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">{option.label}</span>
            {option.hint && (
              <span id={`${name}-${option.value}`} className="block text-sm text-soft">
                {option.hint}
              </span>
            )}
          </span>
        </label>
      ))}
    </div>
  )
}
