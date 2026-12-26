import { ChevronDown } from 'lucide-react'
import { useId, useState } from 'react'
import { CopyValue } from '@/components/admin'
import { Avatar, DetailRow, LocalizedDate } from '@/components/ui'
import { cn } from '@/lib/utils'
import { type LogEntry } from './log.types'

interface Props {
  entry: LogEntry
}

export function LogRow(props: Props) {
  const { entry } = props
  const detailsId = useId()
  const [isOpen, setIsOpen] = useState(false)

  return (
    <li>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={isOpen ? detailsId : undefined}
        onClick={() => setIsOpen(!isOpen)}
        className="flex min-h-16 w-full cursor-pointer items-center gap-3.5 px-4 py-3 text-left hover:bg-accent/5 desk:px-5 large-text:flex-wrap large-text:justify-end"
      >
        <Avatar name={entry.person} />
        <span className="min-w-0 flex-1 large-text:min-w-2/3">
          <span className="block font-semibold wrap-anywhere">{entry.title}</span>
          <span className="block text-sm wrap-anywhere text-soft">{entry.detail}</span>
          <LocalizedDate
            date={entry.date}
            format="timeAgo"
            className="text-sm text-soft sm:hidden"
          />
        </span>
        {entry.trailing}
        <LocalizedDate
          date={entry.date}
          format="timeAgo"
          className="shrink-0 text-sm text-soft max-sm:hidden"
        />
        <ChevronDown
          aria-hidden
          className={cn('size-5 shrink-0 text-soft transition-transform', isOpen && 'rotate-180')}
        />
      </button>
      {isOpen && (
        <div id={detailsId} className="space-y-4 px-4 pb-5 desk:px-5">
          <dl className="inset-lines rounded-list bg-well shadow-sunken">
            <DetailRow label="Date">
              <LocalizedDate date={entry.date} format="dateTime" />
            </DetailRow>
            {entry.facts.map((fact) => (
              <DetailRow key={fact.label} label={fact.label}>
                {fact.value}
              </DetailRow>
            ))}
            <DetailRow label="Entry ID">
              <CopyValue label="entry ID" value={entry.id} />
            </DetailRow>
          </dl>
          {entry.data !== null && entry.data !== undefined && (
            <pre className="rounded-list bg-well p-4 font-mono text-sm/6 wrap-anywhere whitespace-pre-wrap shadow-sunken">
              {JSON.stringify(entry.data, null, 2)}
            </pre>
          )}
        </div>
      )}
    </li>
  )
}
