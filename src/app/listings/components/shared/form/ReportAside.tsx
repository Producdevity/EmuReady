import { type ReactNode } from 'react'
import { Card, Cover, PerformanceBadge } from '@/components/ui'

export interface ReportSummary {
  title: string | undefined
  cover: string | null | undefined
  /** The hardware and the emulator. */
  parts: readonly (string | undefined)[]
}

interface Props {
  summary: ReportSummary
  rating: { rank: number; label: string } | undefined
  children: ReactNode
}

/** On a phone only the buttons stay, at the bottom of the screen. */
export function ReportAside(props: Props) {
  const { title, cover, parts } = props.summary

  return (
    <Card className="max-desk:-mx-(--page-side) max-desk:rounded-b-none max-desk:px-(--page-side) max-desk:pb-[max(1rem,env(safe-area-inset-bottom))] max-desk:shadow-floating">
      <div className="mb-4 flex items-center gap-3 max-desk:hidden">
        <Cover title={title ?? ''} src={cover} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold wrap-anywhere">{title ?? 'No game'}</p>
          <p className="text-sm text-soft">{parts.filter(Boolean).join(', ')}</p>
        </div>
        {props.rating ? (
          <PerformanceBadge rank={props.rating.rank} label={props.rating.label} />
        ) : (
          <p className="shrink-0 text-sm text-soft">No rating</p>
        )}
      </div>
      {props.children}
    </Card>
  )
}
