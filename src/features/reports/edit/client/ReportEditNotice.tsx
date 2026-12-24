import { type ReportEditAccess } from '@/features/reports/edit/shared/report-edit.schemas'
import { cn } from '@/lib/utils'

interface Props {
  access: ReportEditAccess
}

export function ReportEditNotice(props: Props) {
  return (
    <output
      className={cn(
        'block rounded-xl bg-well px-4 py-3 font-medium shadow-sunken',
        !props.access.canEdit && 'text-warning',
      )}
    >
      {getNotice(props.access)}
    </output>
  )
}

function getNotice(access: ReportEditAccess): string {
  if (!access.canEdit) {
    return access.refusal === 'rejected'
      ? 'A moderator has rejected this report, so you can no longer save changes.'
      : 'You can no longer save changes to this report.'
  }
  switch (access.grant) {
    case 'moderator':
      return 'You can edit this report because you are a moderator.'
    case 'pending':
      return 'You can edit this report until a moderator has reviewed it.'
    case 'edit-window':
      return getRemainingTime(access.remainingMinutes ?? 0)
  }
}

function getRemainingTime(minutes: number): string {
  if (minutes < 1) return 'You have less than a minute left to edit this report.'
  return `You can edit this report for another ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`
}
