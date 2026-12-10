'use client'

import { Search, Shield } from 'lucide-react'
import { useState } from 'react'
import { Autocomplete, LoadingSpinner, Pagination } from '@/components/ui'
import { type UserOption, useUserOptions } from '@/features/users/client/hooks/useUserOptions'
import { api } from '@/lib/api'

function VoteAuthorSection() {
  const userOptions = useUserOptions()
  const [author, setAuthor] = useState<UserOption | null>(null)
  const [page, setPage] = useState(1)

  const votesOnAuthorQuery = api.voteInvestigation.getVotesOnAuthorListings.useQuery(
    { authorId: author?.id ?? '', page, limit: 25 },
    { enabled: Boolean(author) },
  )

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
        <Shield className="w-5 h-5" />
        Investigate votes on an author&apos;s reports
      </h2>

      <Autocomplete
        aria-label="Author"
        options={userOptions}
        value={author?.id}
        onChange={(_, option) => {
          setAuthor(option)
          setPage(1)
        }}
        placeholder="Search for the targeted author..."
        leftIcon={<Search className="size-5" />}
      />

      {author && votesOnAuthorQuery.isLoading && (
        <div className="flex justify-center py-8">
          <LoadingSpinner />
        </div>
      )}

      {author && votesOnAuthorQuery.data && (
        <div>
          <h3 className="font-medium text-gray-900 dark:text-white mb-2">
            Voters on reports by {author.name}
          </h3>
          {votesOnAuthorQuery.data.items.length === 0 ? (
            <p className="text-gray-500 dark:text-gray-400 text-sm py-4">
              No votes found on this author&apos;s reports.
            </p>
          ) : (
            <>
              <div className="border dark:border-gray-700 rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 dark:bg-gray-800">
                    <tr>
                      <th className="px-4 py-2 text-left font-medium text-gray-600 dark:text-gray-300">
                        Voter
                      </th>
                      <th className="px-4 py-2 text-right font-medium text-gray-600 dark:text-gray-300">
                        Total
                      </th>
                      <th className="px-4 py-2 text-right font-medium text-gray-600 dark:text-gray-300">
                        Upvotes
                      </th>
                      <th className="px-4 py-2 text-right font-medium text-gray-600 dark:text-gray-300">
                        Downvotes
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                    {votesOnAuthorQuery.data.items.map((voter) => (
                      <tr
                        key={voter.voterId}
                        className="hover:bg-gray-50 dark:hover:bg-gray-800/50"
                      >
                        <td className="px-4 py-2 text-gray-900 dark:text-white">
                          {voter.voterName ?? 'Unknown'}
                        </td>
                        <td className="px-4 py-2 text-right text-gray-600 dark:text-gray-400">
                          {voter.totalVotes}
                        </td>
                        <td className="px-4 py-2 text-right text-green-600 dark:text-green-400">
                          {voter.upvotes}
                        </td>
                        <td className="px-4 py-2 text-right">
                          <span
                            className={
                              voter.downvotes > 0
                                ? 'text-red-600 dark:text-red-400 font-medium'
                                : 'text-gray-600 dark:text-gray-400'
                            }
                          >
                            {voter.downvotes}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {votesOnAuthorQuery.data.pagination.pages > 1 && (
                <div className="mt-4">
                  <Pagination
                    page={page}
                    totalPages={votesOnAuthorQuery.data.pagination.pages}
                    onPageChange={setPage}
                  />
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}

export default VoteAuthorSection
