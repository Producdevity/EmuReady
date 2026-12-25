import Link from 'next/link'
import { Button, EmptyState } from '@/components/ui'
import { reportHref } from '@/data/report-kinds'
import { getLoadErrorReason, getServerAnswer } from '@/lib/trpc-client-errors'
import { type ListingType } from '@/schemas/common'

interface Props {
  reportType: ListingType
  reportId: string
  error: unknown
}

export function ReportLoadError(props: Props) {
  return (
    <div role="alert">
      <EmptyState
        title="This report could not be loaded"
        detail={getServerAnswer(props.error) ?? getLoadErrorReason(props.error)}
        className="py-24"
      >
        <Button asChild variant="secondary">
          <Link href={reportHref(props.reportType, props.reportId)}>Back to the report</Link>
        </Button>
      </EmptyState>
    </div>
  )
}
