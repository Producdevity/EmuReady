import { Plus } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui'
import { REPORT_KINDS } from '@/data/report-kinds'
import { type ListingType } from '@/schemas/common'

interface Props {
  type: ListingType
  size?: 'sm'
  gameId?: string
}

export function AddReportLink(props: Props) {
  const kind = REPORT_KINDS[props.type]
  const query = props.gameId ? `?gameId=${props.gameId}` : ''

  return (
    <Button asChild variant="secondary" size={props.size} icon={Plus}>
      <Link href={`${kind.path}/new${query}`}>{`Add a ${kind.label}`}</Link>
    </Button>
  )
}
