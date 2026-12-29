import {
  reportAddedMetadata,
  ReportAddedPage,
} from '@/app/listings/components/shared/added/ReportAddedPage'

interface Props {
  params: Promise<{ id: string }>
}

export const metadata = reportAddedMetadata

export default function Page(props: Props) {
  return <ReportAddedPage reportType="handheld" params={props.params} />
}
