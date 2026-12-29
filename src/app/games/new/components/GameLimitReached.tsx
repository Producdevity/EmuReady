import Link from 'next/link'
import { AddReportLinks } from '@/components/listings/AddReportLinks'
import { Button } from '@/components/ui'
import { formatCountLabel } from '@/utils/text'
import { AddGameResult } from './AddGameResult'

interface Props {
  reportsNeeded: number
}

export function GameLimitReached(props: Props) {
  return (
    <AddGameResult
      title="You reached the limit for new games"
      detail={`Add ${formatCountLabel('Compatibility Report', props.reportsNeeded)} for games that are already here to raise the limit.`}
    >
      <AddReportLinks />
      <Button asChild variant="secondary">
        <Link href="/games">View games</Link>
      </Button>
    </AddGameResult>
  )
}
