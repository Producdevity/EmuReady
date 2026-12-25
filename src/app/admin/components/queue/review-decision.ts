import { ApprovalStatus } from '@orm'

export interface ReviewDecision {
  status: typeof ApprovalStatus.APPROVED | typeof ApprovalStatus.REJECTED
  notes?: string
}

export const isApproval = (decision: ReviewDecision) => decision.status === ApprovalStatus.APPROVED

export const getDecisionName = (decision: ReviewDecision) =>
  isApproval(decision) ? 'Approval' : 'Rejection'

export const getDecisionResult = (decision: ReviewDecision) =>
  isApproval(decision) ? 'approved' : 'rejected'
