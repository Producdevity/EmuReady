import Link from 'next/link'
import {
  ApprovalStatusBadge,
  Avatar,
  BannedUserBadge,
  Cover,
  ExactDate,
  VerifiedDeveloperBadge,
} from '@/components/ui'
import { REPORT_KINDS } from '@/data/report-kinds'
import getGameImageUrl from '@/utils/images/getGameImageUrl'
import { ApprovalStatus } from '@orm'
import { type ReportPart } from './report'
import { ReportVerifications } from './ReportVerifications'

interface Props extends ReportPart {
  isStatusShown: boolean
}

export function ReportHeading(props: Props) {
  const { author, createdAt, game, status } = props.report

  return (
    <div className="flex items-start gap-3.5 desk:gap-4.5">
      <Cover title={game.title} src={getGameImageUrl(game)} size="md" preload />
      <div className="min-w-0">
        <p className="text-soft">
          {REPORT_KINDS[props.reportType].label}, <ExactDate date={createdAt} format="date" />
        </p>
        <h1 className="mt-0.5 text-[1.625rem] leading-[1.2] font-semibold text-balance wrap-anywhere">
          <Link href={`/games/${game.id}`} className="relative touch-area hover:text-accent">
            {game.title}
          </Link>
        </h1>
        <div className="mt-2 flex flex-wrap items-center gap-x-3.5 gap-y-1.5">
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
        </div>
      </div>
    </div>
  )
}
