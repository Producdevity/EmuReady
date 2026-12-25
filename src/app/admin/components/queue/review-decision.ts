import { formatCountLabel } from '@/utils/text'
import { ApprovalStatus } from '@orm'

export interface ReviewDecision {
  status: typeof ApprovalStatus.APPROVED | typeof ApprovalStatus.REJECTED
  notes?: string
}

export const isApproval = (decision: ReviewDecision) => decision.status === ApprovalStatus.APPROVED

const getDecisionNoun = (decision: ReviewDecision) =>
  isApproval(decision) ? 'approval' : 'rejection'

export const getStatusWord = (status: ApprovalStatus) => status.toLowerCase()

/** For example "Approval not sent" or "3 approvals not sent". */
export function getNotSentText(decisions: readonly ReviewDecision[]) {
  const [first, ...others] = decisions
  if (!first) return ''
  if (others.length === 0) return `${isApproval(first) ? 'Approval' : 'Rejection'} not sent`

  const isMixed = others.some((decision) => decision.status !== first.status)
  const noun = isMixed ? 'decision' : getDecisionNoun(first)
  return `${formatCountLabel(noun, decisions.length)} not sent`
}
