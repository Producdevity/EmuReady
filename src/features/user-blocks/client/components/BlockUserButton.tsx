'use client'

import { Ban, ShieldOff } from 'lucide-react'
import { Button } from '@/components/ui'
import { useUserBlockActions } from '@/features/user-blocks/client/hooks/useUserBlockActions'

interface Props {
  userId: string
  userName: string | null
  blocked: boolean
}

export function BlockUserButton(props: Props) {
  const actions = useUserBlockActions()
  const target = { id: props.userId, name: props.userName }

  return props.blocked ? (
    <Button
      variant="outline"
      size="sm"
      rounded
      icon={ShieldOff}
      onClick={() => actions.unblock(target)}
      disabled={actions.isPending}
    >
      Unblock
    </Button>
  ) : (
    <Button
      variant="ghost"
      size="sm"
      rounded
      icon={Ban}
      onClick={() => actions.block(target)}
      disabled={actions.isPending}
    >
      Block
    </Button>
  )
}
