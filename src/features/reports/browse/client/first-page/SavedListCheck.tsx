import { InlineScript } from '@/components/InlineScript'
import storageKeys from '@/data/storageKeys'
import { REPORTS_PER_PAGE_OPTIONS } from '@/features/reports/browse/shared/report-browse.schemas'

/** What a browser can save about the lists, each with the value that changes nothing. */
const SAVED_CHOICES = [
  [storageKeys.reportFilters.myDevices, '[]'],
  [storageKeys.reportFilters.isColumnHidden, 'false'],
  [storageKeys.pagination.listingsPageSize, String(REPORTS_PER_PAGE_OPTIONS[0])],
  [storageKeys.pagination.pcListingsPageSize, String(REPORTS_PER_PAGE_OPTIONS[0])],
]

const CODE = `try{if(${JSON.stringify(SAVED_CHOICES)}.some(function(choice){var value=localStorage.getItem(choice[0]);return value!==null&&value!==choice[1]}))document.documentElement.dataset.savedList=''}catch(error){}`

/** Marks the document before it shows a list, if this browser has saved another view of it. */
export function SavedListCheck() {
  return <InlineScript code={CODE} />
}
