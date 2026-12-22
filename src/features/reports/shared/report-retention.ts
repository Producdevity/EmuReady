import { ms } from '@/utils/time'

export const DELETED_REPORT_RETENTION_DAYS = 90

export function erasedAt(deletedAt: Date): Date {
  return new Date(deletedAt.getTime() + ms.days(DELETED_REPORT_RETENTION_DAYS))
}

/** Reports deleted before this moment have passed their retention. */
export function retentionCutoff(now: Date): Date {
  return new Date(now.getTime() - ms.days(DELETED_REPORT_RETENTION_DAYS))
}
