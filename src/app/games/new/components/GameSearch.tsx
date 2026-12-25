'use client'

import { skipToken } from '@tanstack/react-query'
import { useSearchParams } from 'next/navigation'
import { type ReactNode, useState } from 'react'
import { type GameService, SERVICE_NAMES } from '@/app/games/new/add-game-methods'
import { type AddingGame } from '@/app/games/new/useAddGame'
import { useFoundGames } from '@/app/games/new/useFoundGames'
import { api } from '@/lib/api'
import { getPlatformId } from '@/utils/system-platform-mapping'
import { AddGameLayout } from './AddGameLayout'
import { FoundGameDetails } from './FoundGameDetails'
import { FoundGames } from './FoundGames'
import { GameSearchForm } from './GameSearchForm'
import { KnownGame } from './KnownGame'

interface Props {
  service: GameService
  adding: AddingGame
  tabs: ReactNode
}

/** The search is in the address, so Back returns to the one before. */
export function GameSearch(props: Props) {
  const params = useSearchParams()
  const title = params.get('q')?.trim() ?? ''
  const systemId = params.get('system')
  const [selectedId, setSelectedId] = useState<number>()

  const systemsQuery = api.systems.get.useQuery()
  const system = systemsQuery.data?.find((candidate) => candidate.id === systemId)
  const gamesQuery = useFoundGames(props.service, title && system ? { title, system } : null)
  const games = gamesQuery.isPlaceholderData ? undefined : gamesQuery.data
  const knownGamesQuery = api.games.checkExistingByNamesAndSystems.useQuery(
    games?.length && system
      ? { games: games.map((game) => ({ name: game.title, systemId: system.id })) }
      : skipToken,
  )

  function getKnownGameId(gameTitle: string) {
    return (
      props.adding.getKnownGameId(gameTitle, systemId) ??
      knownGamesQuery.data?.[`${gameTitle}_${systemId}`]
    )
  }

  function handleSearch(nextTitle: string, nextSystemId: string) {
    setSelectedId(undefined)
    if (nextTitle === title && nextSystemId === systemId) return void gamesQuery.refetch()
    const next = new URLSearchParams({ q: nextTitle, system: nextSystemId })
    window.history.pushState(null, '', `?${next}`)
  }

  const selected = games?.find((game) => game.id === selectedId)
  const selectedKnownId = selected && getKnownGameId(selected.title)

  return (
    <AddGameLayout
      tabs={props.tabs}
      aside={
        selected &&
        system &&
        (selectedKnownId ? (
          <KnownGame key={selected.id} gameId={selectedKnownId} game={selected} />
        ) : (
          <FoundGameDetails
            key={selected.id}
            game={selected}
            isAdding={props.adding.isPending}
            onAdd={(choice) =>
              void props.adding.addGame({
                title: selected.title,
                systemId: system.id,
                imageUrl: choice.coverUrl,
                boxartUrl: selected.boxartUrl,
                bannerUrl: selected.bannerUrl,
                isErotic: choice.isErotic,
                [props.service === 'igdb' ? 'igdbGameId' : 'tgdbGameId']: selected.id,
              })
            }
          />
        ))
      }
    >
      <GameSearchForm
        title={title}
        systemId={systemId}
        systems={systemsQuery.data}
        isSearching={gamesQuery.isFetching}
        onSearch={handleSearch}
      />
      {system && !getPlatformId(props.service, system.key) && (
        <p className="text-sm text-soft">
          {`${system.name} is not linked to a system on ${SERVICE_NAMES[props.service]}, so the results cover every system.`}
        </p>
      )}
      {title && system && (
        <FoundGames
          serviceName={SERVICE_NAMES[props.service]}
          gamesQuery={gamesQuery}
          selectedId={selectedId}
          onSelect={setSelectedId}
          getKnownGameId={getKnownGameId}
        />
      )}
    </AddGameLayout>
  )
}
