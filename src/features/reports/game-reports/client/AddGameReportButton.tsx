'use client'

import { Plus } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui'
import { api } from '@/lib/api'
import { addReportHref } from './add-report-href'
import { gameReportType } from './game-report-type'
import { useGameReportsState } from './useGameReportsState'

interface Props {
  gameId: string
}

/** Adds a report of the type that the page shows. */
export function AddGameReportButton(props: Props) {
  const state = useGameReportsState()
  const facetsQuery = api.gameReports.facets.useQuery({ gameId: props.gameId })
  const facets = facetsQuery.data
  const hasReports = !facets || facets.handheld.total + facets.pc.total > 0

  return (
    <Button asChild size="sm" variant={hasReports ? 'secondary' : 'primary'} icon={Plus}>
      <Link href={addReportHref(gameReportType(state.type, facets), props.gameId)}>Add report</Link>
    </Button>
  )
}
