import { type RouterOutput } from '@/types/trpc'
import { VoteRow } from './VoteRow'

type ModeratorInfo = NonNullable<RouterOutput['listings']['moderatorInfo']>

interface Props {
  votes: ModeratorInfo['votes']
  voteCounts: ModeratorInfo['voteCounts']
}

export function VotesSection(props: Props) {
  const { up, down, nullified } = props.voteCounts

  return (
    <div className="space-y-2">
      <h3 className="font-semibold">
        {nullified > 0
          ? `Votes (${up} up, ${down} down, ${nullified} nullified)`
          : `Votes (${up} up, ${down} down)`}
      </h3>
      {props.votes.length === 0 ? (
        <p className="text-soft">No votes yet</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b text-left text-sm text-soft">
                <th className="w-8 pr-3 pb-2">
                  <span className="sr-only">Vote</span>
                </th>
                <th className="pr-3 pb-2 font-medium">User</th>
                <th className="pr-3 pb-2 font-medium">Trust</th>
                <th className="pr-3 pb-2 font-medium">When</th>
                <th className="pb-2">
                  <span className="sr-only">Status</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {props.votes.map((vote) => (
                <VoteRow key={vote.id} vote={vote} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
