import { ExternalLink, Pencil } from 'lucide-react'
import { type ReactNode } from 'react'
import { AdminUserLink } from '@/app/admin/components/AdminUserLink'
import { GameCover } from '@/app/admin/components/GameCover'
import { DecisionBar, type DecisionBarState } from '@/app/admin/components/queue'
import { RatingMark } from '@/app/admin/components/RatingMark'
import { PlainDetails, plainDetailsClassName } from '@/components/admin'
import {
  getHighestReviewRiskSeverity,
  getReviewRiskGroups,
  ReviewSettings,
  type ReviewSource,
} from '@/components/compatibility/review'
import { ActionMenuLink, Card, DetailRow, LocalizedDate, MarkdownRenderer } from '@/components/ui'
import { RiskNotice } from './RiskNotice'

interface Props {
  report: ReviewSource
  hardware: readonly { label: string; value: string }[]
  reportHref: string
  /** Missing without the permission to edit reports of others. */
  editHref: string | undefined
  bar: DecisionBarState
  children?: ReactNode
}

export function PendingReportCard(props: Props) {
  const { report } = props

  return (
    <Card className="flex flex-col duration-220 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2">
      <div className="flex items-center gap-4">
        <GameCover game={report.game} size="md" />
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2">
          <div className="min-w-0 flex-[1_1_10rem]">
            <h2 className="text-section wrap-anywhere">{report.game.title}</h2>
            <p className="text-soft">{report.game.system.name}</p>
          </div>
          {report.performance && <RatingMark performance={report.performance} />}
        </div>
      </div>

      <RiskNotice report={report} />

      <DecisionBar
        title={report.game.title}
        hasWarning={getHighestReviewRiskSeverity(getReviewRiskGroups(report)) !== null}
        bar={props.bar}
      >
        {props.editHref && (
          <ActionMenuLink icon={Pencil} label="Edit report" href={props.editHref} />
        )}
        <ActionMenuLink
          icon={ExternalLink}
          label="View report"
          href={props.reportHref}
          target="_blank"
        />
      </DecisionBar>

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
        <DetailRow label="Submitted">
          <LocalizedDate date={report.createdAt} format="dateTime" />
        </DetailRow>
      </PlainDetails>

      {report.notes && (
        <div className="mt-4.5">
          <h3 className="mb-1.5 font-semibold">Note</h3>
          <MarkdownRenderer content={report.notes} fallbackToPlainText />
        </div>
      )}

      {props.children}

      <div className="mt-4.5">
        <ReviewSettings
          fieldValues={report.customFieldValues ?? []}
          listClassName={plainDetailsClassName}
        />
      </div>
    </Card>
  )
}
