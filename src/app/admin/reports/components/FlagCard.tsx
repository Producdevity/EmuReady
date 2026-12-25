import { useState } from 'react'
import { AdminUserLink } from '@/app/admin/components/AdminUserLink'
import { type AdminReportWithDetails } from '@/app/admin/reports/adminReport'
import { CopyValue, PlainDetails, StatusBadge } from '@/components/admin'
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
import { useReportChanges } from '@/hooks/admin'
import { api } from '@/lib/api'
import { ReportStatus } from '@orm'
import { FlaggedReport } from './FlaggedReport'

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
  /** Whether the form has unsaved changes. */
  onChange: (hasChanges: boolean) => void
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
  useReportChanges(isChanged, props.onChange)

  return (
    <Card>
      <h2 className="text-section">{FLAG_REASON_NAMES[flag.reason]}</h2>
      <p className="wrap-anywhere text-soft">
        {'Flagged by '}
        <AdminUserLink user={flag.reportedBy} />
        {`, ${flag.reportedBy.email}, `}
        <LocalizedDate date={flag.createdAt} format="date" />
      </p>
      {flag.description && (
        <p className="mt-3 wrap-anywhere whitespace-pre-line">{flag.description}</p>
      )}
      <FlaggedReport report={report} />
      <PlainDetails className="mt-3">
        <DetailRow label="Author">
          <AdminUserLink user={report.author} />
        </DetailRow>
        <DetailRow label="Other flags on this report">{report.flagCount - 1}</DetailRow>
        {report.author && (
          <DetailRow label={`Other flags on ${report.author.name ?? 'this user'}`}>
            {otherFlags ?? '...'}
          </DetailRow>
        )}
        {flag.reviewedAt && (
          <DetailRow label="Last change">
            <LocalizedDate date={flag.reviewedAt} format="dateTime" />
            <span className="block text-sm text-soft">
              {`by ${flag.reviewedBy ? (flag.reviewedBy.name ?? 'a user without a name') : 'a former member'}`}
            </span>
          </DetailRow>
        )}
        <DetailRow label="Flag ID">
          <CopyValue label="the flag ID" value={flag.id} />
        </DetailRow>
      </PlainDetails>
      {props.canManage ? (
        <form
          className="mt-5 space-y-5"
          onSubmit={(event) => {
            event.preventDefault()
            props.onSave(status, notes.trim() || undefined)
          }}
        >
          <div className="@container">
            <p aria-hidden className="mb-2 font-medium">
              Status
            </p>
            <SegmentedControl
              label="Status"
              options={STATUSES}
              value={status}
              onChange={setStatus}
              className="@max-[26rem]:grid @max-[26rem]:grid-flow-row @max-[26rem]:grid-cols-2"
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
