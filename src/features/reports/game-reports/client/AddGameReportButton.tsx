import { Plus } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui'
import { type ListingType } from '@/schemas/common'
import { addReportHref } from './add-report-href'
import { useGameFacets } from './useGameFacets'

interface Props {
  gameId: string
  type: ListingType
}

/** Adds a report of the type that the page shows. Without reports the answer below has the button. */
export function AddGameReportButton(props: Props) {
  const { facets } = useGameFacets(props.gameId)
  if (facets?.[props.type].total === 0) return null

  return (
    <Button asChild size="sm" variant="secondary" icon={Plus} className="max-desk:justify-start">
      <Link href={addReportHref(props.type, props.gameId)}>Add report</Link>
    </Button>
  )
}
