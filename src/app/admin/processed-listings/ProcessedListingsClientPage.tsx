'use client'

import { useUrlParams } from '@/hooks/useUrlParams'
import { HandheldProcessedReports } from './HandheldProcessedReports'
import { PcProcessedReports } from './PcProcessedReports'

export default function ProcessedListingsClientPage() {
  const isPc = useUrlParams().params.get('type') === 'pc'
  return isPc ? <PcProcessedReports /> : <HandheldProcessedReports />
}
