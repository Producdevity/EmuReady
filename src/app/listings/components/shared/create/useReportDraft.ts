import storageKeys from '@/data/storageKeys'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { type ListingType } from '@/schemas/common'
import { type ReportDraft, ReportDraftSchema } from './report-draft.schemas'

/** One unfinished report of each kind, kept in this browser. */
export function useReportDraft(userId: string, reportType: ListingType) {
  const [draft, setDraft] = useLocalStorage(
    `${storageKeys.newListing.draft}:${userId}:${reportType}`,
    null,
    ReportDraftSchema,
  )

  function store(next: ReportDraft | null): boolean {
    try {
      setDraft(next, { notifyOnError: false })
      return true
    } catch {
      return false
    }
  }

  return { draft, save: (next: ReportDraft) => store(next), clear: () => store(null) }
}
