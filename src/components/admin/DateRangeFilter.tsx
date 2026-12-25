import { format, parseISO, subDays } from 'date-fns'
import { ChevronDown } from 'lucide-react'
import { Button, FormField, Input, Popover, PopoverContent, PopoverTrigger } from '@/components/ui'
import { useLocalizedDate } from '@/utils/date'
import { type DateRange } from './date-range'

const PERIODS = [
  { days: 7, label: 'Last 7 days' },
  { days: 30, label: 'Last 30 days' },
]

interface Props {
  value: DateRange
  onChange: (range: DateRange) => void
}

export function DateRangeFilter(props: Props) {
  const { from, to } = props.value
  const { formatDate } = useLocalizedDate()
  const choice =
    from && to
      ? `${formatDate(parseISO(from))} to ${formatDate(parseISO(to))}`
      : from
        ? `Since ${formatDate(parseISO(from))}`
        : to
          ? `Until ${formatDate(parseISO(to))}`
          : 'All'

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="secondary" className="max-w-full gap-2 px-4">
          <span className="font-normal text-soft">Dates</span>
          <span className="truncate">{choice}</span>
          <ChevronDown aria-hidden className="size-4.5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" aria-label="Dates" className="w-72 space-y-4 p-4">
        <FormField label="First day">
          {(field) => (
            <Input
              {...field}
              type="date"
              max={to ?? undefined}
              value={from ?? ''}
              onChange={(event) => props.onChange({ from: event.target.value || null, to })}
            />
          )}
        </FormField>
        <FormField label="Last day">
          {(field) => (
            <Input
              {...field}
              type="date"
              min={from ?? undefined}
              value={to ?? ''}
              onChange={(event) => props.onChange({ from, to: event.target.value || null })}
            />
          )}
        </FormField>
        <div className="flex flex-wrap gap-2">
          {PERIODS.map((period) => (
            <Button
              key={period.days}
              variant="secondary"
              size="sm"
              onClick={() =>
                props.onChange({
                  from: format(subDays(new Date(), period.days - 1), 'yyyy-MM-dd'),
                  to: null,
                })
              }
            >
              {period.label}
            </Button>
          ))}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => props.onChange({ from: null, to: null })}
          >
            All dates
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
