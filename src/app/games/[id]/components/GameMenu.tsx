'use client'

import { Pencil, ShieldUser } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { ActionMenu, ActionMenuItem, DialogPresence } from '@/components/ui'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus } from '@orm'
import { EditGameDialog } from './EditGameDialog'
import { type Game, type Viewer } from './game'

interface Props {
  game: Game
  viewer: Viewer | null | undefined
}

export function GameMenu(props: Props) {
  const { game, viewer } = props
  const router = useRouter()
  const [isEditing, setIsEditing] = useState(false)

  if (!viewer) return null

  const canEditGames = hasPermission(viewer.permissions, PERMISSIONS.EDIT_GAMES)
  const isOwnPendingGame = game.submittedBy === viewer.id && game.status === ApprovalStatus.PENDING
  if (!canEditGames && !isOwnPendingGame) return null

  return (
    <>
      <ActionMenu label="More for this game" className="size-10 rounded-lg">
        <ActionMenuItem icon={Pencil} label="Edit game" onSelect={() => setIsEditing(true)} />
        {canEditGames && (
          <ActionMenuItem
            icon={ShieldUser}
            label="View in admin"
            onSelect={() => router.push(`/admin/games/${game.id}`)}
          />
        )}
      </ActionMenu>
      <DialogPresence>
        {isEditing && (
          <EditGameDialog game={game} viewer={viewer} onClose={() => setIsEditing(false)} />
        )}
      </DialogPresence>
    </>
  )
}
