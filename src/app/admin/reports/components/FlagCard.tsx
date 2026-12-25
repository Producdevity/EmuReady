import { ExternalLink } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { AdminUserLink } from '@/app/admin/components/AdminUserLink'
import { type AdminReportWithDetails } from '@/app/admin/reports/adminReport'
import { PlainDetails, StatusBadge } from '@/components/admin'
import {
  Button,
  Card,
  DetailRow,
  FormField,
  LocalizedDate,
  SegmentedControl,
  TextArea,
} from '@/components/ui'
import { FLAG_REASON_NAMES } from '@/features/reports/flag/shared/flag-reasons'
import { api } from '@/lib/api'
import { ReportStatus } from '@orm'

const STATUSES = [
  { value: ReportStatus.PENDING, label: 'Pending' },
  { value: ReportStatus.UNDER_REVIEW, label: 'In review' },
  { value: ReportStatus.RESOLVED, label: 'Resolved' },
  { value: ReportStatus.DISMISSED, label: 'Dismissed' },
]

const STATUS_HINTS: Record<ReportStatus, string> = {
  [ReportStatus.PENDING]: 'Nobody has looked at the flag yet.',
  [ReportStatus.UNDER_REVIEW]: 'Someone is looking at the flag.',
  [ReportStatus.RESOLVED]: 'The flag was right and the report or user was dealt with.',
  [ReportStatus.DISMISSED]: 'The flag was wrong or needs no action.',
}

interface Props {
  flag: AdminReportWithDetails
  canManage: boolean
  isSaving: boolean
  onSave: (status: ReportStatus, reviewNotes: string | undefined) => void
  onDelete: () => void
  /** Missing without the permission to delete reports of others. */
  onDeleteReport: (() => void) | undefined
}

export function FlagCard(props: Props) {
  const { flag } = props
  const report = flag.compatibilityReport
  const [status, setStatus] = useState<ReportStatus>(flag.status)
  const [notes, setNotes] = useState(flag.reviewNotes ?? '')
  const statsQuery = api.listingReports.getUserReportStats.useQuery(
    { userId: report.author?.id ?? '' },
    { enabled: Boolean(report.author) },
  )
  const otherFlags = statsQuery.data && Math.max(0, statsQuery.data.totalReports - 1)
  const isChanged = status !== flag.status || notes.trim() !== (flag.reviewNotes ?? '')

  return (
    <Card>
      <div className="flex flex-wrap items-start gap-3">
        <div className="mr-auto min-w-0">
          <h2 className="text-section wrap-anywhere">{report.gameTitle}</h2>
          <p className="text-soft">
            {`${report.reportLabel} by `}
            <AdminUserLink user={report.author} />
          </p>
        </div>
        <Button asChild variant="secondary" size="sm" icon={ExternalLink}>
          <Link href={report.href} target="_blank">
            View report
          </Link>
        </Button>
      </div>
      <PlainDetails className="mt-3">
        <DetailRow label="Reason">{FLAG_REASON_NAMES[flag.reason]}</DetailRow>
        <DetailRow label="Flagged by">
          <AdminUserLink user={flag.reportedBy} />
          <span className="block text-sm text-soft">{flag.reportedBy.email}</span>
        </DetailRow>
        <DetailRow label="Date">
          <LocalizedDate date={flag.createdAt} format="dateTime" />
        </DetailRow>
        <DetailRow label={report.hardwareFieldLabel}>{report.hardwareLabel}</DetailRow>
        <DetailRow label="Emulator">{report.emulatorName}</DetailRow>
        {otherFlags !== undefined && (
          <DetailRow label="Other flags on this user">{otherFlags}</DetailRow>
        )}
        {flag.reviewedAt && (
          <DetailRow label="Last change">
            <LocalizedDate date={flag.reviewedAt} format="dateTime" />
            <span className="block text-sm text-soft">
              {`by ${flag.reviewedBy?.name ?? 'a former member'}`}
            </span>
          </DetailRow>
        )}
      </PlainDetails>
      {flag.description && (
        <p className="mt-4 wrap-anywhere whitespace-pre-line">{flag.description}</p>
      )}
      {props.canManage ? (
        <form
          className="mt-5 space-y-5"
          onSubmit={(event) => {
            event.preventDefault()
            props.onSave(status, notes.trim() || undefined)
          }}
        >
          <div>
            <p aria-hidden className="mb-2 font-medium">
              Status
            </p>
            <SegmentedControl
              label="Status"
              options={STATUSES}
              value={status}
              onChange={setStatus}
              className="max-w-full overflow-x-auto"
            />
            <p className="mt-2 text-sm text-soft">{STATUS_HINTS[status]}</p>
          </div>
          <FormField label="Review note" hint="Only moderators see this.">
            {(control) => (
              <TextArea
                {...control}
                rows={3}
                maxLength={1000}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
            )}
          </FormField>
          <div className="flex flex-wrap gap-3">
            <Button type="submit" isLoading={props.isSaving} disabled={!isChanged}>
              Save
            </Button>
            {props.onDeleteReport && (
              <Button variant="danger" onClick={props.onDeleteReport}>
                Delete report
              </Button>
            )}
            <Button variant="secondary" onClick={props.onDelete} disabled={props.isSaving}>
              Delete flag
            </Button>
          </div>
        </form>
      ) : (
        <PlainDetails className="mt-3">
          <DetailRow label="Status">
            <StatusBadge status={flag.status} />
          </DetailRow>
          {flag.reviewNotes && <DetailRow label="Review note">{flag.reviewNotes}</DetailRow>}
        </PlainDetails>
      )}
    </Card>
  )
}
