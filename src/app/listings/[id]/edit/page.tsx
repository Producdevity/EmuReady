import {
  editReportMetadata,
  EditReportPage,
} from '@/app/listings/components/shared/edit/EditReportPage'

interface Props {
  params: Promise<{ id: string }>
}

export const metadata = editReportMetadata

export default function Page(props: Props) {
  return <EditReportPage reportType="handheld" params={props.params} />
}
