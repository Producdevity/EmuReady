import { Avatar, ListRow } from '@/components/ui'

interface Props {
  name: string
  votes: number
  yesVotes: number
  /** The most votes of anyone in the list, which fill the bar. */
  mostVotes: number
  /** How much of all votes went to this person, in percent. */
  percentage?: number
  href?: string
  isSelected?: boolean
  onSelect?: () => void
}

function formatPercentage(percentage: number) {
  return percentage < 1 ? 'under 1%' : `${Math.round(percentage)}%`
}

/** How many votes a person gave or got, next to the others. */
export function VoteShareRow(props: Props) {
  const { percentage } = props
  const share = props.mostVotes > 0 ? (props.votes / props.mostVotes) * 100 : 0

  return (
    <ListRow
      href={props.href}
      onClick={props.onSelect}
      isSelected={props.isSelected}
      title={props.name}
      detail={[
        `${props.yesVotes} Yes, ${props.votes - props.yesVotes} No`,
        percentage !== undefined && `${formatPercentage(percentage)} of all votes`,
      ]
        .filter(Boolean)
        .join(', ')}
      leading={<Avatar name={props.name} />}
      trailing={
        <>
          <span aria-hidden className="h-2 w-20 overflow-hidden rounded-full bg-well shadow-sunken">
            <span className="block h-full rounded-full bg-fill" style={{ width: `${share}%` }} />
          </span>
          <span className="min-w-8 text-right font-semibold tabular-nums">
            {props.votes.toLocaleString('en')}
          </span>
        </>
      }
    />
  )
}
