import Link from 'next/link'
import { Button, LocalizedDate, NoticePage } from '@/components/ui'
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
    <NoticePage
      title="Your Compatibility Report was deleted"
      detail={
        isOwnRequest ? (
          <>It was deleted at your request {deletedAt}.</>
        ) : (
          <>
            A moderator deleted it {deletedAt}. Reason:{' '}
            {REPORT_DELETION_REASON_LABELS[props.notice.reason]}.
          </>
        )
      }
    >
      <Button variant="secondary" asChild>
        <Link href={props.backHref}>Browse Compatibility Reports</Link>
      </Button>
    </NoticePage>
  )
}
