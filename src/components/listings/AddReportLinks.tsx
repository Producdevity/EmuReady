import { Plus } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui'
import { REPORT_KINDS } from '@/data/report-kinds'
import { addReportHref } from '@/features/reports/game-reports/client/add-report-href'
import { ListingType } from '@/schemas/common'

interface Props {
  gameId?: string
  onSelect?: () => void
  secondary?: boolean
}
export function AddReportLinks(props: Props) {
  return ListingType.options.map((type) => (
    <Button asChild key={type} variant={props.secondary ? 'secondary' : 'primary'} icon={Plus}>
      <Link href={addReportHref(type, props.gameId)} onClick={props.onSelect}>
        Add {REPORT_KINDS[type].label}
      </Link>
    </Button>
  ))
}
