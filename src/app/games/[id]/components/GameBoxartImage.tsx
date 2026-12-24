'use client'

import { type Game } from '@orm'
import { GameBoxartContent } from './GameBoxartContent'

export interface Props {
  game: Pick<Game, 'id' | 'title' | 'systemId' | 'status' | 'submittedBy' | ImageField> & {
    system?: { name: string; tgdbPlatformId?: number | null }
  }
  width?: number
  height?: number
  className?: string
}

export type ImageField = 'imageUrl' | 'boxartUrl' | 'bannerUrl'

export function GameBoxartImage(props: Props) {
  return <GameBoxartContent key={props.game.id} {...props} />
}
