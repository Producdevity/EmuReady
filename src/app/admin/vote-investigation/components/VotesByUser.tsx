import { UserVoteList } from '@/app/admin/components/votes/UserVoteList'
import { VoteCountActions } from '@/app/admin/components/votes/VoteCountActions'
import { VoteWarning } from '@/app/admin/components/votes/VoteWarning'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { AdminErrorState, AdminFacts } from '@/components/admin'
import { EmptyState, List, ListSkeleton, Section } from '@/components/ui'
import { api } from '@/lib/api'
import getErrorMessage from '@/utils/getErrorMessage'
import { pluralize } from '@/utils/text'
import { VoteShareRow } from './VoteShareRow'

interface Props {
  user: { id: string; name: string }
}

export function VotesByUser(props: Props) {
  const { user } = props
  const analysisQuery = api.voteInvestigation.analyzePatterns.useQuery({ userId: user.id })
  const analysis = analysisQuery.data
  const summary = analysis?.summary
  const authors = analysis?.targetedAuthors ?? []
  const mostVotes = Math.max(0, ...authors.map((author) => author.totalVotes))

  if (analysisQuery.error && !analysis) {
    return (
      <AdminErrorState
        message={getErrorMessage(analysisQuery.error)}
        onRetry={() => void analysisQuery.refetch()}
      />
    )
  }

  return (
    <>
      <AdminFacts
        facts={[
          {
            value: summary?.totalVotes,
            label: `${pluralize('vote', summary?.totalVotes)} on reports`,
          },
          { value: summary?.upvotes, label: 'Yes' },
          {
            value: summary?.downvotes,
            label: summary ? `No, ${Math.round(summary.downvotePercentage)}%` : 'No',
          },
          { value: summary?.votesLast24h, label: 'in 24 hours' },
          { value: summary?.votesLast7d, label: 'in 7 days' },
          { value: summary?.averageVotesPerDay, label: 'a day on average' },
          { value: summary?.nullifiedVotes, label: 'not counted' },
        ]}
      />
      {analysis && <VoteWarning flags={analysis.flags} />}
      <div className="grid grid-cols-1 items-start gap-x-7 gap-y-11 xl:grid-cols-2">
        <Section title="Votes went to">
          <p className="-mt-2 mb-3 text-sm text-soft">Users with the most No votes come first.</p>
          {!analysis ? (
            <ListSkeleton rows={4} />
          ) : authors.length === 0 ? (
            <EmptyState title="No votes yet" />
          ) : (
            <List surface="flat">
              {authors.map((author) => (
                <VoteShareRow
                  key={author.authorId}
                  name={author.authorName ?? 'Unnamed user'}
                  votes={author.totalVotes}
                  yesVotes={author.totalVotes - author.downvotes}
                  mostVotes={mostVotes}
                  percentage={author.concentration}
                  href={`${ADMIN_ROUTES.USERS}/${author.authorId}`}
                />
              ))}
            </List>
          )}
        </Section>
        <Section
          title="All votes"
          actions={summary && <VoteCountActions user={user} summary={summary} />}
        >
          <UserVoteList userId={user.id} />
        </Section>
      </div>
    </>
  )
}
