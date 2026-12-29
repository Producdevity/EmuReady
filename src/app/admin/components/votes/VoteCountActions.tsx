import { useState } from 'react'
import { Button } from '@/components/ui'
import { VoteCountDialog, type VoteCountChange } from './VoteCountDialog'

interface Props {
  user: { id: string; name: string }
  summary: { totalVotes: number; nullifiedVotes: number }
}

export function VoteCountActions(props: Props) {
  const [change, setChange] = useState<VoteCountChange | null>(null)

  return (
    <>
      {props.summary.nullifiedVotes > 0 && (
        <Button variant="secondary" size="sm" onClick={() => setChange('restore')}>
          Count votes again
        </Button>
      )}
      {props.summary.totalVotes > 0 && (
        <Button variant="secondary" size="sm" onClick={() => setChange('nullify')}>
          Do not count votes
        </Button>
      )}
      {change && (
        <VoteCountDialog
          change={change}
          user={props.user}
          summary={props.summary}
          onClose={() => setChange(null)}
        />
      )}
    </>
  )
}
