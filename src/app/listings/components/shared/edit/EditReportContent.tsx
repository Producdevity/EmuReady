import { type ListingType } from '@/schemas/common'
import { EditReport } from './EditReport'

interface Props {
  reportType: ListingType
  params: Promise<{ id: string }>
}

export async function EditReportContent(props: Props) {
  const { id } = await props.params
  return <EditReport reportType={props.reportType} reportId={id} />
}
