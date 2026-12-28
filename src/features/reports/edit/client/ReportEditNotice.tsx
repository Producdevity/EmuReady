import { type ReportEditAccess } from '@/features/reports/edit/shared/report-edit.schemas'

interface Props {
  access: ReportEditAccess
}

const STYLES = {
  open: 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-900/20 dark:text-blue-300',
  closed:
    'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-300',
}

export function ReportEditNotice(props: Props) {
  return (
    <output
      className={`block rounded-lg border p-3 text-sm ${props.access.canEdit ? STYLES.open : STYLES.closed}`}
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
