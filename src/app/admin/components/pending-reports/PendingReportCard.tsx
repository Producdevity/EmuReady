import { Check, ExternalLink, Pencil, X } from 'lucide-react'
import Link from 'next/link'
import { type ReactNode } from 'react'
import { AdminUserLink } from '@/app/admin/components/AdminUserLink'
import { GameCover } from '@/app/admin/components/GameCover'
import { PlainDetails, plainDetailsClassName } from '@/components/admin'
import {
  ReviewRiskWarningBanner,
  ReviewSettings,
  type ReviewSource,
} from '@/components/compatibility/review'
import {
  Button,
  Card,
  DetailRow,
  LocalizedDate,
  MarkdownRenderer,
  PerformanceBadge,
} from '@/components/ui'

interface Props {
  report: ReviewSource
  hardware: readonly { label: string; value: string }[]
  reportHref: string
  /** Missing without the permission to edit reports of others. */
  editHref: string | undefined
  isDeciding: boolean
  onApprove: () => void
  onReject: () => void
  children?: ReactNode
}

export function PendingReportCard(props: Props) {
  const { report } = props

  return (
    <Card>
      <div className="flex items-center gap-4">
        <GameCover game={report.game} size="md" />
        <div className="min-w-0 flex-1">
          <h2 className="text-section wrap-anywhere">{report.game.title}</h2>
          <p className="text-soft">{report.game.system.name}</p>
        </div>
        {report.performance && (
          <PerformanceBadge
            rank={report.performance.rank}
            label={report.performance.label}
            description={report.performance.description}
          />
        )}
      </div>

      <ReviewRiskWarningBanner
        authorRiskProfile={report.authorRiskProfile}
        submissionRiskProfile={report.submissionRiskProfile}
        className="mt-4"
      />

      <PlainDetails className="mt-3">
        {props.hardware.map((part) => (
          <DetailRow key={part.label} label={part.label}>
            {part.value}
          </DetailRow>
        ))}
        <DetailRow label="Emulator">{report.emulator.name}</DetailRow>
        <DetailRow label="User">
          <AdminUserLink user={report.author} />
        </DetailRow>
        <DetailRow label="Sent">
          <LocalizedDate date={report.createdAt} format="dateTime" />
        </DetailRow>
      </PlainDetails>

      {report.notes && (
        <div className="mt-4.5">
          <h3 className="mb-1.5 font-semibold">Note</h3>
          <MarkdownRenderer content={report.notes} fallbackToPlainText />
        </div>
      )}

      <div className="mt-4.5">
        <ReviewSettings
          fieldValues={report.customFieldValues ?? []}
          listClassName={plainDetailsClassName}
        />
      </div>

      {props.children}

      <div className="mt-6 flex flex-wrap gap-3">
        <Button icon={Check} onClick={props.onApprove} isLoading={props.isDeciding}>
          Approve
        </Button>
        <Button variant="danger" icon={X} onClick={props.onReject} disabled={props.isDeciding}>
          Reject
        </Button>
        {props.editHref && (
          <Button asChild variant="secondary" icon={Pencil}>
            <Link href={props.editHref}>Edit</Link>
          </Button>
        )}
        <Button asChild variant="secondary" icon={ExternalLink}>
          <Link href={props.reportHref} target="_blank" rel="noopener noreferrer">
            View report
          </Link>
        </Button>
      </div>
      <p className="mt-3 text-sm text-soft">The next report opens after your choice.</p>
    </Card>
  )
}
