'use client'

import { Ban, User } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { z } from 'zod'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { BanUserDialog } from '@/app/admin/user-bans/components/BanUserDialog'
import { useAdminUser } from '@/app/admin/users/useAdminUser'
import { getUserActions } from '@/app/admin/users/user'
import { getUserName } from '@/app/admin/utils/user-name'
import { AdminErrorState, AdminPage } from '@/components/admin'
import {
  Autocomplete,
  Badge,
  Button,
  EmptyState,
  ListSkeleton,
  SegmentedControl,
} from '@/components/ui'
import { useUserOptions } from '@/features/users/client/hooks/useUserOptions'
import { useUrlParams } from '@/hooks/useUrlParams'
import { api } from '@/lib/api'
import getErrorMessage from '@/utils/getErrorMessage'
import { VotesByUser } from './components/VotesByUser'
import { VotesForUser } from './components/VotesForUser'

const AddressSchema = z.object({
  userId: z.uuid().nullable().catch(null),
  votes: z.enum(['by', 'for']).catch('by'),
})

const KIND_OPTIONS = [
  { value: 'by', label: 'Votes by a user' },
  { value: 'for', label: 'Votes for a user' },
] as const

export default function AdminVoteInvestigationClientPage() {
  const { params, changeParams } = useUrlParams()
  const address = AddressSchema.parse({ userId: params.get('userId'), votes: params.get('votes') })
  const userOptions = useUserOptions()
  const viewer = api.users.me.useQuery().data
  const userQuery = useAdminUser(address.userId)
  const [isBanning, setIsBanning] = useState(false)
  const user = userQuery.data

  function show(change: { userId?: string | null; votes?: 'by' | 'for' }) {
    changeParams(
      (next) => {
        const { userId, votes } = { ...address, ...change }
        if (userId) next.set('userId', userId)
        else next.delete('userId')
        if (votes === 'for') next.set('votes', votes)
        else next.delete('votes')
      },
      { push: true },
    )
  }

  return (
    <AdminPage
      title="Vote investigation"
      actions={
        <SegmentedControl
          label="Kind of votes"
          options={KIND_OPTIONS}
          value={address.votes}
          onChange={(votes) => show({ votes })}
        />
      }
    >
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-[1_1_18rem] desk:max-w-md">
          <Autocomplete
            aria-label="User"
            options={userOptions}
            value={address.userId}
            onChange={(userId) => show({ userId })}
            selectedOption={user ? { id: user.id, name: getUserName(user) } : null}
            placeholder="Choose a user"
            searchPlaceholder="Search name or email"
          />
        </div>
        {user && (
          <>
            {user.isBanned && <Badge variant="danger">Banned</Badge>}
            <Button asChild variant="secondary">
              <Link href={`${ADMIN_ROUTES.USERS}/${user.id}`}>
                <User aria-hidden />
                View record
              </Link>
            </Button>
            {getUserActions(viewer, user).canBan && (
              <Button variant="secondary" icon={Ban} onClick={() => setIsBanning(true)}>
                Ban user
              </Button>
            )}
          </>
        )}
      </div>
      {!address.userId ? (
        <EmptyState
          title="No user chosen"
          detail="Choose a user to see who they vote for, or who votes for them."
        />
      ) : userQuery.error && !user ? (
        <AdminErrorState
          message={getErrorMessage(userQuery.error)}
          onRetry={() => void userQuery.refetch()}
        />
      ) : user === undefined ? (
        <ListSkeleton rows={6} />
      ) : user === null ? (
        <EmptyState title="User not found" detail="The account may have been deleted." />
      ) : address.votes === 'for' ? (
        <VotesForUser
          key={user.id}
          userId={user.id}
          onViewVotesBy={(userId) => show({ userId, votes: 'by' })}
        />
      ) : (
        <VotesByUser key={user.id} user={{ id: user.id, name: getUserName(user) }} />
      )}
      {isBanning && user && <BanUserDialog userId={user.id} onClose={() => setIsBanning(false)} />}
    </AdminPage>
  )
}
