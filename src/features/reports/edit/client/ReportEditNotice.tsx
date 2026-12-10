import { ApprovalStatus } from '@orm'
import { type ReportEditAccess } from '../shared/report-edit.schemas'

interface Props {
  access: ReportEditAccess
}

export function ReportEditNotice(props: Props) {
  return (
    <p className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-700 dark:border-blue-800 dark:bg-blue-900/20 dark:text-blue-300">
      {getNotice(props.access)}
    </p>
  )
}

function getNotice(access: ReportEditAccess): string {
  if (access.remainingMinutes !== null) {
    return access.remainingMinutes < 1
      ? 'You have less than a minute left to edit this report.'
      : `You can edit this report for another ${access.remainingMinutes} ${access.remainingMinutes === 1 ? 'minute' : 'minutes'}.`
  }
  if (access.isOwner && access.status === ApprovalStatus.PENDING) {
    return 'You can edit this report until a moderator has reviewed it.'
  }
  return 'You can edit this report because you are a moderator.'
}
