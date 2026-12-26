import Link from 'next/link'
import { type ReactNode, useEffect } from 'react'
import { cn } from '@/lib/utils'

interface Suggestion {
  href: string
  content: ReactNode
}

export interface SuggestionSection {
  title: string
  rows: Suggestion[]
}

interface Props {
  id: string
  label: string
  sections: SuggestionSection[]
  /** Below the sections, such as a link to everything that matches. */
  lastRow?: Suggestion | null
  markedHref: string | undefined
  /** The rows belong to an earlier text. */
  isOutdated: boolean
  onMark: (href: string) => void
  onOpen: () => void
}

export function getSuggestionId(listId: string, href: string) {
  return `${listId}-${href}`
}

export function SuggestionList(props: Props) {
  const { id, markedHref } = props

  useEffect(() => {
    if (!markedHref) return
    document.getElementById(getSuggestionId(id, markedHref))?.scrollIntoView({ block: 'nearest' })
  }, [id, markedHref])

  function renderRow({ href, content }: Suggestion, className?: string) {
    return (
      <Link
        key={href}
        id={getSuggestionId(id, href)}
        href={href}
        role="option"
        aria-selected={href === markedHref}
        tabIndex={-1}
        prefetch={false}
        // Safari does not focus a clicked link, so the field would lose the focus and close the list.
        onMouseDown={(event) => event.preventDefault()}
        onMouseMove={() => props.onMark(href)}
        onClick={props.onOpen}
        className={cn(
          'flex min-h-13 items-center gap-3 large-text:flex-wrap rounded-lg px-2.5 py-1.5 text-left',
          href === markedHref && 'bg-accent/8',
          className,
        )}
      >
        {content}
      </Link>
    )
  }

  return (
    <div
      id={id}
      role="listbox"
      aria-label={props.label}
      className={cn('transition-opacity', props.isOutdated && 'opacity-60')}
    >
      {props.sections.map((section) => (
        <div key={section.title} role="group" aria-label={section.title}>
          <p aria-hidden className="px-2.5 pt-2.5 pb-1 text-left text-sm text-soft">
            {section.title}
          </p>
          {section.rows.map((row) => renderRow(row))}
        </div>
      ))}
      {props.lastRow &&
        renderRow(props.lastRow, 'mt-1 min-h-11 justify-between font-semibold text-accent')}
    </div>
  )
}
