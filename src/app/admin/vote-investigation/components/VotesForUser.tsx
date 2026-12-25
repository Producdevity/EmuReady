import { useState } from 'react'
import { VoteRow } from '@/app/admin/components/votes/VoteRow'
import { AdminFacts, AdminListView } from '@/components/admin'
import { Button, List, Section } from '@/components/ui'
import { api } from '@/lib/api'
import { formatCountLabel, pluralize } from '@/utils/text'
import { VoteShareRow } from './VoteShareRow'

const VOTERS_PER_PAGE = 10
const FIRST_VOTES = 20

interface Props {
  userId: string
  /** Shows everything that a voter voted for. */
  onViewVotesBy: (userId: string) => void
}

export function VotesForUser(props: Props) {
  const [page, setPage] = useState(1)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [fullListOf, setFullListOf] = useState<string | null>(null)
  const query = api.voteInvestigation.getVotesOnAuthorListings.useQuery(
    { authorId: props.userId, page, limit: VOTERS_PER_PAGE },
    { placeholderData: (previous) => previous },
  )
  const voters = query.data?.items
  const summary = query.data?.summary
  const mostVotes = Math.max(0, ...(voters ?? []).map((other) => other.totalVotes))
  const voter = voters?.find((other) => other.voterId === selectedId) ?? voters?.[0]
  const votes =
    voter && voter.voterId === fullListOf ? voter.votes : voter?.votes.slice(0, FIRST_VOTES)

  return (
    <>
      <AdminFacts
        facts={[
          {
            value: summary?.totalVotes,
            label: `${pluralize('vote', summary?.totalVotes)} received`,
          },
          { value: summary?.upvotes, label: 'Yes' },
          { value: summary?.downvotes, label: 'No' },
          {
            value: query.data?.pagination.total,
            label: pluralize('voter', query.data?.pagination.total),
          },
          { value: summary?.largestVoterVotes, label: 'most from one user' },
        ]}
      />
      <div className="grid grid-cols-1 items-start gap-x-7 gap-y-11 desk:grid-cols-2">
        <Section title="Voters">
          <p className="-mt-2 mb-3 text-sm text-soft">Users with the most No votes come first.</p>
          <AdminListView
            rows={voters}
            query={query}
            pagination={query.data?.pagination}
            onPageChange={setPage}
            empty={{ title: 'No votes yet', detail: 'Votes on reports of this user show here.' }}
          >
            {(rows) => (
              <List surface="flat">
                {rows.map((other) => (
                  <VoteShareRow
                    key={other.voterId}
                    name={other.voterName ?? 'Unnamed user'}
                    votes={other.totalVotes}
                    yesVotes={other.upvotes}
                    mostVotes={mostVotes}
                    isSelected={other === voter}
                    onSelect={() => setSelectedId(other.voterId)}
                  />
                ))}
              </List>
            )}
          </AdminListView>
        </Section>
        {voter && votes && (
          <Section
            title={`Votes by ${voter.voterName ?? 'this user'}`}
            actions={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => props.onViewVotesBy(voter.voterId)}
              >
                View all votes
              </Button>
            }
          >
            <List surface="flat">
              {votes.map((vote) => (
                <VoteRow key={vote.id} vote={vote} />
              ))}
            </List>
            {votes.length < voter.votes.length && (
              <Button
                variant="secondary"
                className="mt-4"
                onClick={() => setFullListOf(voter.voterId)}
              >
                {`Show all ${formatCountLabel('vote', voter.votes.length)}`}
              </Button>
            )}
          </Section>
        )}
      </div>
    </>
  )
}
