import { type ListingType } from '@/schemas/common'
import { ReportAdded } from './ReportAdded'

interface Props {
  reportType: ListingType
  params: Promise<{ id: string }>
}

export async function ReportAddedContent(props: Props) {
  const { id } = await props.params
  return <ReportAdded reportType={props.reportType} reportId={id} />
}
