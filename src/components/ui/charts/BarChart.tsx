import { cn } from '@/lib/utils'

interface Bar {
  key: string
  value: number
  /** Says what the bar stands for, for example "December 3: 12 reports". */
  label: string
  /** The short text below the bar. Every second one shows. */
  tick: string
}

interface Props {
  bars: readonly Bar[]
}

export function BarChart(props: Props) {
  const highest = Math.max(1, ...props.bars.map((bar) => bar.value))

  return (
    <ol className="flex h-44 items-end gap-1.5 sm:gap-2.5">
      {props.bars.map((bar, index) => (
        <li
          key={bar.key}
          title={bar.label}
          className="relative flex h-full min-w-0 flex-1 flex-col justify-end gap-1.5"
        >
          <span className="sr-only">{bar.label}</span>
          <span
            aria-hidden
            className="min-h-0.5 rounded-t-md rounded-b-xs bg-fill"
            style={{ height: `${(bar.value / highest) * 100}%` }}
          />
          <span
            aria-hidden
            className={cn(
              'text-center text-xs whitespace-nowrap text-soft tabular-nums',
              index % 2 === 1 && 'invisible',
            )}
          >
            {bar.tick}
          </span>
        </li>
      ))}
    </ol>
  )
}
