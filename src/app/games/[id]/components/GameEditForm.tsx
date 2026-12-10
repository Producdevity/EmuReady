'use client'

import { useState } from 'react'
import { EditButton } from '@/components/ui'
import { type RouterOutput } from '@/types/trpc'
import { GameEditModal } from './GameEditModal'

interface Props {
  gameData: RouterOutput['games']['byId']
}

export function GameEditForm(props: Props) {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <>
      <EditButton title="Edit Game" onClick={() => setIsOpen(true)} />
      {isOpen && <GameEditModal game={props.gameData} onClose={() => setIsOpen(false)} />}
    </>
  )
}
