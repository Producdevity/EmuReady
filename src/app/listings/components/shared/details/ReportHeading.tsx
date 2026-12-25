import Link from 'next/link'
import {
  ApprovalStatusBadge,
  Avatar,
  BannedUserBadge,
  VerifiedDeveloperBadge,
} from '@/components/ui'
import getGameImageUrl from '@/utils/images/getGameImageUrl'
import { ApprovalStatus } from '@orm'
import { type ReportPart } from './report'
import { ReportHeadingLayout } from './ReportHeadingLayout'
import { ReportVerifications } from './ReportVerifications'

interface Props extends ReportPart {
  isStatusShown: boolean
}

export function ReportHeading(props: Props) {
  const { author, createdAt, game, status } = props.report

  return (
    <ReportHeadingLayout
      reportType={props.reportType}
      createdAt={createdAt}
      game={{ id: game.id, title: game.title, cover: getGameImageUrl(game) }}
    >
      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <Avatar name={author?.name} src={author?.profileImage} size="sm" />
        {author ? (
          <Link
            href={`/users/${author.id}`}
            className="relative touch-area min-w-0 font-medium wrap-anywhere hover:text-accent"
          >
            {author.name ?? 'Anonymous'}
          </Link>
        ) : (
          'Anonymous'
        )}
        <BannedUserBadge isBanned={author?.isBanned ?? false} />
        {props.report.isVerifiedDeveloper && <VerifiedDeveloperBadge showText />}
      </span>
      <ReportVerifications
        emulatorName={props.report.emulator.name}
        verifications={props.report.developerVerifications}
      />
      {props.isStatusShown && status !== ApprovalStatus.PENDING && (
        <ApprovalStatusBadge status={status} showText />
      )}
    </ReportHeadingLayout>
  )
}
