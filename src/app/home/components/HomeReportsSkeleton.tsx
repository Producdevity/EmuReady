import { Skeleton } from '@/components/ui/Skeleton'
import { HOME_PAGE_LIMITS } from '@/data/constants'
import { HomeReportGrid } from './HomeReportGrid'

export function HomeReportsSkeleton() {
  return (
    <HomeReportGrid isHidden>
      {Array.from({ length: HOME_PAGE_LIMITS.REPORTS }, (_, index) => (
        <li key={index}>
          <Skeleton className="h-32.5 rounded-list" />
        </li>
      ))}
    </HomeReportGrid>
  )
}
