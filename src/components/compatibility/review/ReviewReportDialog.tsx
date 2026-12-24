'use client'

import Link from 'next/link'
import { useState } from 'react'
import {
  Button,
  Cover,
  DetailList,
  DetailRow,
  LocalizedDate,
  MarkdownRenderer,
  Modal,
} from '@/components/ui'
import { getRatingColors } from '@/data/ratings'
import { REPORT_KINDS } from '@/data/report-kinds'
import { type ListingType } from '@/schemas/common'
import getImageUrl from '@/utils/getImageUrl'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import { ApprovalStatus } from '@orm'
import { RejectionNotesField } from './RejectionNotesField'
import { ReviewRiskWarningBanner } from './ReviewRiskWarningBanner'
import { ReviewSettings } from './ReviewSettings'
import { type ReviewDecision, type ReviewSource } from './reviewSource'

interface Props {
  reportType: ListingType
  report: ReviewSource
  decision: ReviewDecision
  isSubmitting: boolean
  onClose: () => void
  onSubmit: (rejectionNotes: string | undefined) => void
}

/** Mount it only while it is open, so every review starts with empty notes. */
export function ReviewReportDialog(props: Props) {
  const [notes, setNotes] = useState('')
  const report = props.report
  const isRejection = props.decision === ApprovalStatus.REJECTED
  const hasRisk = Boolean(
    report.authorRiskProfile?.highestSeverity ?? report.submissionRiskProfile?.highestSeverity,
  )
  const authorId = report.author?.id ?? report.authorId

  return (
    <Modal
      isOpen
      onClose={props.onClose}
      title={`${isRejection ? 'Reject' : 'Approve'} ${REPORT_KINDS[props.reportType].label}: ${report.game.title}`}
      isBusy={props.isSubmitting}
      size="xl"
    >
      <form
        className="space-y-6"
        onSubmit={(event) => {
          event.preventDefault()
          props.onSubmit(isRejection ? notes.trim() || undefined : undefined)
        }}
      >
        <ReviewRiskWarningBanner
          authorRiskProfile={report.authorRiskProfile}
          submissionRiskProfile={report.submissionRiskProfile}
        />

        <div className="flex items-center gap-4">
          <Cover
            title={report.game.title}
            src={report.game.imageUrl && getImageUrl(report.game.imageUrl, report.game.title)}
            size="sm"
          />
          <p className="min-w-0 text-soft">
            <strong className="block font-semibold text-ink wrap-anywhere">
              {report.game.title}
            </strong>
            {report.game.system.name}
          </p>
        </div>

        <DetailList>
          {report.performance && (
            <DetailRow label="Rating">
              <span className={getRatingColors(report.performance.rank).text}>
                {report.performance.label}
              </span>
              {report.performance.description && (
                <span className="block text-sm font-normal text-soft">
                  {report.performance.description}
                </span>
              )}
            </DetailRow>
          )}
          {'device' in report ? (
            <DetailRow label="Device">{brandedName(report.device)}</DetailRow>
          ) : (
            <>
              <DetailRow label="Graphics card">{graphicsLabel(report.gpu)}</DetailRow>
              <DetailRow label="Processor">{brandedName(report.cpu)}</DetailRow>
            </>
          )}
          <DetailRow label="Emulator">{report.emulator.name}</DetailRow>
          <DetailRow label="Submitted by">
            {authorId ? (
              <Link
                href={`/users/${authorId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent hover:underline"
              >
                {report.author?.name || 'Unknown'}
              </Link>
            ) : (
              'Anonymous'
            )}
          </DetailRow>
          <DetailRow label="Submitted">
            <LocalizedDate date={report.createdAt} format="dateTime" />
          </DetailRow>
        </DetailList>

        {report.notes && (
          <div>
            <h3 className="mb-2 font-semibold">Note</h3>
            <MarkdownRenderer content={report.notes} fallbackToPlainText />
          </div>
        )}

        <ReviewSettings fieldValues={report.customFieldValues ?? []} />

        {isRejection && <RejectionNotesField value={notes} onChange={setNotes} />}

        <div className="sticky -bottom-4 -mx-4 -mb-4 flex justify-end gap-3 border-t bg-surface px-4 py-3 sm:-bottom-6 sm:-mx-6 sm:-mb-6 sm:px-6">
          <Button variant="secondary" onClick={props.onClose} disabled={props.isSubmitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant={isRejection || hasRisk ? 'danger' : 'primary'}
            isLoading={props.isSubmitting}
          >
            {isRejection ? 'Confirm Rejection' : hasRisk ? 'Approve Anyway' : 'Confirm Approval'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
