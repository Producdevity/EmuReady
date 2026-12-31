'use client'

import { useSearchParams } from 'next/navigation'
import { use, useState } from 'react'
import { Button } from '@/components/ui'
import { type ListingType } from '@/schemas/common'
import { AddReportForm } from './AddReportForm'
import { getLinkKey, isDraftOfLink, readLinkConfig } from './link-storage'
import { type ReportDraft } from './report-draft.schemas'
import { type LinkSearch, namesOtherParts } from './report-link'
import { ReportLinkNotice } from './ReportLinkNotice'
import { useReportDraft } from './useReportDraft'
import { type ReportSources } from './useReportSources'

interface Props {
  userId: string
  isReviewed: boolean
  reportType: ListingType
  sources: Promise<ReportSources>
  onCreated: () => void
}

export function ReportEditor(props: Props) {
  const { reportType, userId } = props
  const sources = use(props.sources)
  const searchParams = useSearchParams()
  const handheld = useReportDraft(userId, 'handheld')
  const pc = useReportDraft(userId, 'pc')
  const drafts = { handheld: handheld.draft, pc: pc.draft }

  const [form, setForm] = useState(() => {
    const draft = drafts[reportType]
    if (draft && isAboutOtherReport(searchParams, reportType, draft)) {
      return { key: 0, draft: null, offeredAt: draft.savedAt.getTime() }
    }
    return { key: 0, draft, offeredAt: null }
  })
  const storedDraft = drafts[reportType]
  const offered = storedDraft?.savedAt.getTime() === form.offeredAt ? storedDraft : null

  function restart(draft: ReportDraft | null) {
    setForm({ key: form.key + 1, draft, offeredAt: null })
  }

  function openOffered(draft: ReportDraft) {
    const store = reportType === 'handheld' ? handheld : pc
    store.save({ ...draft, linkKey: getLinkKey(searchParams) })
    restart(draft)
  }

  return (
    <>
      {offered && (
        <div className="page-width flex flex-wrap items-center gap-3 pt-5">
          <p className="mr-auto">
            {`You have a draft${offered.game ? ` for ${offered.game.title}` : ''}. A new report replaces it.`}
          </p>
          <Button variant="secondary" size="sm" onClick={() => openOffered(offered)}>
            Open draft
          </Button>
        </div>
      )}
      {!form.draft && (
        <ReportLinkNotice
          failed={sources.link.failed}
          reason={sources.link.reason}
          reportType={reportType}
        />
      )}
      <AddReportForm
        key={form.key}
        userId={userId}
        isReviewed={props.isReviewed}
        reportType={reportType}
        draft={form.draft}
        drafts={drafts}
        sources={sources}
        onStart={restart}
        onCreated={props.onCreated}
      />
    </>
  )
}

function isAboutOtherReport(search: LinkSearch, reportType: ListingType, draft: ReportDraft) {
  if (isDraftOfLink(search, draft)) return false
  return readLinkConfig(search) !== null || namesOtherParts(search, reportType, draft)
}
