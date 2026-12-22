import { type Metadata } from 'next'
import {
  getReportDetailMetadata,
  ReportDetailPage,
} from '@/app/listings/components/shared/details/ReportDetailPage'

interface Props {
  params: Promise<{ id: string }>
}

export function generateMetadata(props: Props): Promise<Metadata> {
  return getReportDetailMetadata({ reportType: 'handheld', params: props.params })
}

export default function Page(props: Props) {
  return <ReportDetailPage reportType="handheld" params={props.params} />
}
