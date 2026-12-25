import { Plus } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui'
import { addReportHref } from './add-report-href'
import { useGameFacets } from './useGameFacets'

interface Props {
  gameId: string
}

/** Adds a report of the type that the page shows. Without reports the answer below has the button. */
export function AddGameReportButton(props: Props) {
  const { type, facets } = useGameFacets(props.gameId)
  if (facets?.[type].total === 0) return null

  return (
    <Button asChild size="sm" variant="secondary" icon={Plus}>
      <Link href={addReportHref(type, props.gameId)}>Add report</Link>
    </Button>
  )
}
