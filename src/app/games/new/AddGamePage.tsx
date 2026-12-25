'use client'

import { useUser } from '@clerk/nextjs'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useEffectEvent } from 'react'
import { SignedOutPage } from '@/components/auth/SignedOutPage'
import { LoadError, SegmentedTabs } from '@/components/ui'
import { api } from '@/lib/api'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm'
import { ADD_GAME_METHODS, type AddGameMethod } from './add-game-methods'
import { AddGamePageSkeleton } from './components/AddGamePageSkeleton'
import { GameAdded } from './components/GameAdded'
import { GameLimitReached } from './components/GameLimitReached'
import { GameSearch } from './components/GameSearch'
import { ManualGame } from './components/ManualGame'
import { useAddGame } from './useAddGame'

interface Props {
  method: AddGameMethod
}

export function AddGamePage(props: Props) {
  const router = useRouter()
  const params = useSearchParams()
  const clerkUser = useUser()
  const viewerQuery = api.users.me.useQuery(undefined, { enabled: !!clerkUser.user })
  const viewer = viewerQuery.data
  const adding = useAddGame()

  const isAuthor = roleIncludesRole(viewer?.role, Role.AUTHOR)
  const mustSearch = props.method === 'manual' && Boolean(viewer) && !isAuthor

  function getHref(method: AddGameMethod) {
    const { href } = ADD_GAME_METHODS.find((option) => option.id === method) ?? ADD_GAME_METHODS[0]
    const search = params.toString()
    return search ? `${href}?${search}` : href
  }

  const showSearch = useEffectEvent(() => router.replace(getHref('igdb')))
  useEffect(() => {
    if (mustSearch) showSearch()
  }, [mustSearch])

  if (clerkUser.isLoaded && !clerkUser.user) {
    return <SignedOutPage title="Add game" detail="Sign in to add a game" />
  }

  if ((viewerQuery.isError && !viewer) || viewer === null) {
    return (
      <LoadError
        title="Your account could not be loaded"
        error={viewerQuery.error}
        onRetry={() => viewerQuery.refetch()}
        isRetrying={viewerQuery.isRefetching}
        className="py-24"
      />
    )
  }

  if (!viewer || mustSearch) return <AddGamePageSkeleton />

  if (adding.result?.type === 'added') {
    return (
      <GameAdded
        gameId={adding.result.gameId}
        title={adding.result.title}
        isPublic={isAuthor}
        onAddAnother={adding.reset}
      />
    )
  }

  if (adding.result?.type === 'limit') {
    return <GameLimitReached reportsNeeded={adding.result.reportsNeeded} />
  }

  const tabs = (
    <SegmentedTabs
      tabs={ADD_GAME_METHODS.filter((method) => method.id !== 'manual' || isAuthor)}
      activeTab={props.method}
      onTabChange={(method) => router.push(getHref(method))}
      className="grid w-full"
    />
  )

  return (
    <div className="page-width pt-5 pb-16 desk:pt-7">
      <h1 className="mb-5 text-title">Add game</h1>
      {props.method === 'manual' ? (
        <ManualGame viewer={viewer} adding={adding} tabs={tabs} searchHref={getHref('igdb')} />
      ) : (
        <GameSearch service={props.method} adding={adding} tabs={tabs} />
      )}
    </div>
  )
}
