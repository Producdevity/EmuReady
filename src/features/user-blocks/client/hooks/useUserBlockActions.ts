'use client'

import { useConfirmDialog } from '@/components/ui'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'

interface BlockTarget {
  id: string
  name: string | null
}

export function useUserBlockActions() {
  const utils = api.useUtils()
  const confirm = useConfirmDialog()

  // A block changes which reports, comments, votes and people every list shows.
  async function refreshVisibleContent() {
    await Promise.all([
      utils.users.invalidate(),
      utils.social.invalidate(),
      utils.listings.invalidate(),
      utils.pcListings.invalidate(),
      utils.games.invalidate(),
      utils.bookmarks.invalidate(),
    ])
  }

  const blockMutation = api.social.blockUser.useMutation({
    onSuccess: async () => {
      toast.success('User blocked')
      await refreshVisibleContent()
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const unblockMutation = api.social.unblockUser.useMutation({
    onSuccess: async () => {
      toast.success('User unblocked')
      await refreshVisibleContent()
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  async function block(target: BlockTarget) {
    const confirmed = await confirm({
      title: `Block ${target.name ?? 'this user'}?`,
      description:
        "You will no longer see each other's Compatibility Reports, comments or votes, and neither of you can comment on or vote on the other's content. Blocking also removes any follows and friendship between you. They are not notified, and you can unblock them later from your profile.",
      confirmText: 'Block',
      confirmVariant: 'destructive',
    })
    if (!confirmed) return
    blockMutation.mutate({ userId: target.id })
  }

  async function unblock(target: BlockTarget) {
    const confirmed = await confirm({
      title: `Unblock ${target.name ?? 'this user'}?`,
      description:
        "You will see each other's Compatibility Reports, comments and votes again, and you can interact with each other's content. Follows and friendships removed by the block are not restored.",
      confirmText: 'Unblock',
    })
    if (!confirmed) return
    unblockMutation.mutate({ userId: target.id })
  }

  return { block, unblock, isPending: blockMutation.isPending || unblockMutation.isPending }
}
