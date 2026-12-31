'use client'

import { useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { Button } from '@/components/ui'
import { api } from '@/lib/api'
import { type ListingType } from '@/schemas/common'
import { AddReportForm } from './AddReportForm'
import { AddReportSkeleton } from './AddReportSkeleton'
import { type ReportDraft } from './report-draft.schemas'
import { asksForOtherReport, continuesDraft, readLinkConfig } from './report-link'
import { ReportLinkNotice } from './ReportLinkNotice'
import { type LastReports, useLastReports } from './useLastReports'
import { useReportDraft } from './useReportDraft'
import { type ReportLink, useReportLink } from './useReportLink'

interface Props {
  userId: string
  /** Reports of authors and higher roles are public at once. */
  isReviewed: boolean
  reportType: ListingType
}

export function NewReport(props: Props) {
  const { reportType, userId } = props
  const searchParams = useSearchParams()
  const [config, setConfig] = useState(() => readLinkConfig(searchParams))
  const drafts = {
    handheld: useReportDraft(userId, 'handheld').draft,
    pc: useReportDraft(userId, 'pc').draft,
  }
  const [offered] = useState(() => {
    const draft = drafts[reportType]
    if (!draft || continuesDraft(searchParams, reportType)) return null
    return asksForOtherReport(searchParams, config, reportType, draft)
      ? { draft, reportType }
      : null
  })
  const [form, setForm] = useState(() => ({
    key: 0,
    draft: offered ? null : drafts[reportType],
  }))

  function restart(draft: ReportDraft | null) {
    setForm({ key: form.key + 1, draft })
  }

  const last = useLastReports()
  // The choice of a saved PC would push the fields down when it comes later.
  const presets = api.pcListings.presets.get.useQuery({})
  const { link, isLoading: isLinkLoading } = useReportLink(searchParams, config)
  // The form keeps what it started with, also when something newer is loaded later.
  const [start, setStart] = useState<{ lastReports: LastReports; link: ReportLink } | null>(null)
  if (!start && !last.isLoading && !presets.isLoading && !isLinkLoading) {
    setStart({ lastReports: last.reports, link })
  }
  if (!start) return <AddReportSkeleton />

  // Of all parts only the game is still filled in when it loads later.
  const failed = start.link.failed.filter(
    (part) => part !== 'gameId' || link.failed.includes('gameId'),
  )
  const isOffered =
    offered?.reportType === reportType &&
    form.key === 0 &&
    drafts[reportType]?.savedAt.getTime() === offered.draft.savedAt.getTime()

  return (
    <>
      {isOffered && (
        <div className="page-width flex flex-wrap items-center gap-3 pt-5">
          <p className="mr-auto">
            {`You have a draft${offered.draft.game ? ` for ${offered.draft.game.title}` : ''}. A new report replaces it.`}
          </p>
          <Button variant="secondary" size="sm" onClick={() => restart(offered.draft)}>
            Open draft
          </Button>
        </div>
      )}
      {!form.draft && (
        <ReportLinkNotice failed={failed} reason={start.link.reason} reportType={reportType} />
      )}
      <AddReportForm
        key={form.key}
        userId={userId}
        isReviewed={props.isReviewed}
        reportType={reportType}
        draft={form.draft}
        drafts={drafts}
        lastReports={start.lastReports}
        link={start.link}
        onStart={restart}
        onCreated={() => {
          restart(null)
          setConfig(null)
          setStart(null)
        }}
      />
    </>
  )
}
