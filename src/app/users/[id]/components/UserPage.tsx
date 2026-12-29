'use client'

import Link from 'next/link'
import { notFound } from 'next/navigation'
import { useUserPageState } from '@/app/users/[id]/useUserPageState'
import { Button, LoadError, NoticePage } from '@/components/ui'
import { useIsVisitor } from '@/hooks/useIsVisitor'
import { api } from '@/lib/api'
import { isTRPCNotFoundError } from '@/lib/trpc-client-errors'
import { LimitedUser } from './LimitedUser'
import { UserActions } from './UserActions'
import { UserActivity } from './UserActivity'
import { UserHeading } from './UserHeading'
import { UserPageSkeleton } from './UserPageSkeleton'
import { UserStats } from './UserStats'

const PAGE_SIZE = 16

interface Props {
  userId: string
}

export function UserPage(props: Props) {
  const state = useUserPageState()
  const search = state.search || undefined
  const userQuery = api.users.getUserById.useQuery(
    {
      userId: props.userId,
      listingsPage: state.getPage('listings'),
      listingsLimit: PAGE_SIZE,
      listingsSearch: search,
      listingsRating: state.filters.rating,
      listingsSystem: state.filters.system,
      listingsEmulator: state.filters.emulator,
      listingsDevice: state.filters.device,
      pcListingsPage: state.getPage('pcListings'),
      pcListingsLimit: PAGE_SIZE,
      pcListingsSearch: search,
      pcListingsEmulator: state.filters.pcEmulator,
      votesPage: state.getPage('votes'),
      votesLimit: PAGE_SIZE,
      votesSearch: search,
    },
    { placeholderData: (previous) => previous },
  )
  const isVisitor = useIsVisitor()
  const viewerQuery = api.users.me.useQuery(undefined, { enabled: !isVisitor })

  if (userQuery.isPending || (!isVisitor && viewerQuery.isPending)) return <UserPageSkeleton />

  if (userQuery.isError) {
    if (isTRPCNotFoundError(userQuery.error)) notFound()
    if (userQuery.error.data?.code === 'FORBIDDEN') {
      return (
        <NoticePage title="This profile is not available">
          <Button asChild variant="secondary">
            <Link href="/">Go home</Link>
          </Button>
        </NoticePage>
      )
    }
  }

  if (!userQuery.data) {
    return (
      <div className="page-width pt-5 pb-16 desk:pt-7">
        <LoadError
          title="The profile could not be loaded"
          error={userQuery.error}
          onRetry={() => userQuery.refetch()}
          isRetrying={userQuery.isRefetching}
        />
      </div>
    )
  }

  const user = userQuery.data
  const viewer = viewerQuery.data ?? null
  if (user.limitedProfile) return <LimitedUser user={user} viewer={viewer} />

  return (
    <div className="page-width grid grid-cols-1 gap-x-8 gap-y-7 pt-5 pb-16 desk:grid-cols-[minmax(0,26.25rem)_minmax(0,1fr)] desk:pt-7">
      <div className="space-y-4">
        <UserHeading user={user} />
        <UserActions user={user} viewer={viewer} />
        <UserStats user={user} deviceId={state.filters.device} />
      </div>
      <UserActivity user={user} viewer={viewer} state={state} />
    </div>
  )
}
