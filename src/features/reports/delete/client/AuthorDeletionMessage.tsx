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

  return (
    <div className="container mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
      <div className="mb-4 rounded-full bg-gray-100 p-3 text-gray-500 dark:bg-gray-800 dark:text-gray-400">
        <Trash2 className="h-6 w-6" />
      </div>
      <h1 className="mb-2 text-2xl font-bold text-gray-900 dark:text-white">
        Your Compatibility Report was deleted
      </h1>
      <p className="mb-6 text-gray-600 dark:text-gray-400">
        {isOwnRequest ? (
          <>
            It was deleted at your request{' '}
            <LocalizedDate date={props.notice.deletedAt} format="timeAgo" />.
          </>
        ) : (
          <>
            A moderator deleted it <LocalizedDate date={props.notice.deletedAt} format="timeAgo" />.
            Reason: {REPORT_DELETION_REASON_LABELS[props.notice.reason]}.
          </>
        )}
      </p>
      <Button variant="secondary" asChild>
        <Link href={props.backHref}>Browse Compatibility Reports</Link>
      </Button>
    </div>
  )
}
