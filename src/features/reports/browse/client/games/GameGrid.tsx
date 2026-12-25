import { type ReactNode } from 'react'
import { useArrowFocus } from '@/hooks/useArrowFocus'
import { useListMotion } from '@/hooks/useListMotion'
import { useReturnToOpened } from '@/hooks/useReturnToOpened'
import { gameGridClassName } from './game-grid'

interface Props {
  gameIds: string[]
  children: ReactNode
}

export function GameGrid(props: Props) {
  const listRef = useReturnToOpened<HTMLUListElement>(props.gameIds.length > 0, 10)
  useListMotion(listRef, props.gameIds, 'grid')
  useArrowFocus(listRef, '[data-item] > a')

  return (
    <ul ref={listRef} className={gameGridClassName}>
      {props.children}
    </ul>
  )
}
