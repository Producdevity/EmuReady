import { OtherReports } from '@/app/admin/components/pending-reports'
import { usePcReportRatings } from '@/features/reports/ratings/client/useReportRatings'

interface Props {
  cpuId: string
  /** Missing with the graphics of the processor. */
  gpuId: string | null
}

export function PcPartRatings(props: Props) {
  const { cpuId, gpuId } = props
  const ratings = usePcReportRatings(gpuId ? { gpuId } : { cpuId })
  return <OtherReports part={gpuId ? 'graphics card' : 'processor'} ratings={ratings} />
}
