'use client'

import { useHomeDevice } from '@/app/home/useHomeDevice'
import { useReportRatings } from '@/features/reports/ratings/client/useReportRatings'
import { HomeRatingsCard } from './HomeRatingsCard'

export function HomeRatings() {
  const { device, isPending } = useHomeDevice()
  const ratings = useReportRatings({ deviceId: device?.id }, !isPending)

  return <HomeRatingsCard hasDevice={device !== null} ratings={ratings} />
}
