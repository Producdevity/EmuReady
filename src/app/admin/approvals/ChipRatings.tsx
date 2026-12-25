import { OtherReports } from '@/app/admin/components/pending-reports'
import { useReportRatings } from '@/features/reports/ratings/client/useReportRatings'

interface Props {
  device: { id: string; soc: { id: string } | null }
}

export function ChipRatings(props: Props) {
  const { id, soc } = props.device
  const ratings = useReportRatings(soc ? { socId: soc.id } : { deviceId: id })
  return <OtherReports part={soc ? 'chip' : 'device'} ratings={ratings} />
}
