'use client'

import { useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { Button } from '@/components/ui'
import { api } from '@/lib/api'
import { type ListingType } from '@/schemas/common'
import { AddReportForm } from './AddReportForm'
import { AddReportSkeleton } from './AddReportSkeleton'
import { type ReportDraft } from './report-draft.schemas'
import { type LastReports, useLastReports } from './useLastReports'
import { useReportDraft } from './useReportDraft'

interface Props {
  userId: string
  /** Reports of authors and higher roles are public at once. */
  isReviewed: boolean
  reportType: ListingType
}

/** Opens the draft of this kind, or offers it when the address asks for another game. */
export function NewReport(props: Props) {
  const { reportType, userId } = props
  const gameId = useSearchParams().get('gameId')
  const drafts = {
    handheld: useReportDraft(userId, 'handheld').draft,
    pc: useReportDraft(userId, 'pc').draft,
  }
  const [offered] = useState(() => {
    const draft = drafts[reportType]
    return draft && gameId && draft.game?.id !== gameId ? { draft, reportType } : null
  })
  const [form, setForm] = useState(() => ({
    key: 0,
    draft: offered ? null : drafts[reportType],
  }))

  function start(draft: ReportDraft | null) {
    setForm({ key: form.key + 1, draft })
  }

  const last = useLastReports()
  // The choice of a saved PC would push the fields down when it comes later.
  const presets = api.pcListings.presets.get.useQuery({})
  // The form keeps the reports it started with, also when a newer one is loaded later.
  const [lastReports, setLastReports] = useState<LastReports | null>(null)
  if (!lastReports && !last.isLoading && !presets.isLoading) setLastReports(last.reports)
  if (!lastReports) return <AddReportSkeleton />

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
          <Button variant="secondary" size="sm" onClick={() => start(offered.draft)}>
            Open draft
          </Button>
        </div>
      )}
      <AddReportForm
        key={form.key}
        userId={userId}
        isReviewed={props.isReviewed}
        reportType={reportType}
        draft={form.draft}
        drafts={drafts}
        lastReports={lastReports}
        onStart={start}
        onCreated={() => {
          start(null)
          setLastReports(null)
        }}
      />
    </>
  )
}
