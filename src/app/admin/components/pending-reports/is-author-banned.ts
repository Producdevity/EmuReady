import { type ReviewSource } from '@/components/compatibility/review'
import { RISK_SIGNAL_TYPES } from '@/schemas/authorRisk'

export function isAuthorBanned(report: Pick<ReviewSource, 'authorRiskProfile'>) {
  const signals = report.authorRiskProfile?.signals ?? []
  return signals.some((signal) => signal.type === RISK_SIGNAL_TYPES.ACTIVE_BAN)
}
