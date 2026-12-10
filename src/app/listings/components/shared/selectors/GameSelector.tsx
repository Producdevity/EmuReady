'use client'

import { Puzzle } from 'lucide-react'
import { type Ref } from 'react'
import { Autocomplete, ImageRenderer } from '@/components/ui'
import { type GameChoice, useGameOptions } from '@/features/games/client/hooks/useGameOptions'
import getImageUrl from '@/utils/getImageUrl'
import { ApprovalStatus } from '@orm'
import { getSelectorFieldProps, SelectorField } from './SelectorField'

interface Props {
  game: GameChoice | null
  onChange: (game: GameChoice | null) => void
  errorMessage?: string
  ref?: Ref<HTMLButtonElement>
}

export function GameSelector({ ref, ...props }: Props) {
  const options = useGameOptions()
  const field = { id: 'report-game', label: 'Game', errorMessage: props.errorMessage }

  return (
    <SelectorField
      {...field}
      selected={
        props.game && {
          leftContent: <GameThumbnail game={props.game} />,
          title: props.game.title,
          subtitle: props.game.system.name,
          badge:
            props.game.status === ApprovalStatus.PENDING ? (
              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-200">
                Pending
              </span>
            ) : undefined,
          onClear: () => props.onChange(null),
        }
      }
    >
      <Autocomplete
        {...getSelectorFieldProps(field)}
        value={null}
        onChange={(_, option) => props.onChange(option?.game ?? null)}
        options={options}
        ref={ref}
        leftIcon={<Puzzle className="w-5 h-5" />}
        placeholder="Search for a game..."
        searchPlaceholder="Search for a game..."
      />
    </SelectorField>
  )
}

function GameThumbnail(props: { game: GameChoice }) {
  const imageUrl = props.game.boxartUrl ?? props.game.imageUrl

  if (!imageUrl) {
    return (
      <div className="w-12 h-16 rounded-lg bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
        <Puzzle className="w-6 h-6 text-gray-400" />
      </div>
    )
  }
  return (
    <div className="relative w-12 h-16 rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-700">
      <ImageRenderer
        src={getImageUrl(imageUrl, props.game.title)}
        alt={props.game.title}
        fill
        className="object-cover"
        sizes="48px"
      />
    </div>
  )
}
