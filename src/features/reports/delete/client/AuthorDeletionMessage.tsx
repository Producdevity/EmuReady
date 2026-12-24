import { Trash2 } from 'lucide-react'
import Link from 'next/link'
import { Button, LocalizedDate } from '@/components/ui'
import { REPORT_DELETION_REASON_LABELS } from '@/data/report-deletion-reasons'
import { type AuthorDeletionNotice } from '@/features/reports/shared/report-deletion.schemas'
import { ReportDeletionReason } from '@orm'

interface Props {
  notice: AuthorDeletionNotice
  backHref: string
}

export function AuthorDeletionMessage(props: Props) {
  const isOwnRequest = props.notice.reason === ReportDeletionReason.AUTHOR_REQUEST
  const deletedAt = <LocalizedDate date={props.notice.deletedAt} format="timeAgo" />

  return (
    <div className="page-width flex flex-col items-center py-24 text-center">
      <Trash2 aria-hidden className="mb-4 size-9 text-soft" strokeWidth={1.75} />
      <h1 className="mb-2 text-title text-balance">Your Compatibility Report was deleted</h1>
      <p className="mb-6 text-soft">
        {isOwnRequest ? (
          <>It was deleted at your request {deletedAt}.</>
        ) : (
          <>
            A moderator deleted it {deletedAt}. Reason:{' '}
            {REPORT_DELETION_REASON_LABELS[props.notice.reason]}.
          </>
        )}
      </p>
      <Button variant="secondary" asChild>
        <Link href={props.backHref}>Browse Compatibility Reports</Link>
      </Button>
    </div>
  )
}
