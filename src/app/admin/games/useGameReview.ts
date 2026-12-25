import { useConfirmDialog } from '@/components/ui'
import { api } from '@/lib/api'
import { runWithToast } from '@/utils/runWithToast'
import { ApprovalStatus } from '@orm'

interface ReviewedGame {
  id: string
  title: string
  status: ApprovalStatus
}

type GameDecision = typeof ApprovalStatus.APPROVED | typeof ApprovalStatus.REJECTED

/** Every action asks first where it hides a game, and resolves to whether it was done. */
export function useGameReview() {
  const utils = api.useUtils()
  const confirm = useConfirmDialog()
  const review = api.games.approveGame.useMutation()
  const changeStatus = api.games.updateStatus.useMutation()

  function refresh() {
    return Promise.all([
      utils.games.getPendingGames.invalidate(),
      utils.games.get.invalidate(),
      utils.games.stats.invalidate(),
    ])
  }

  async function submit(game: ReviewedGame, status: GameDecision) {
    if (game.status === ApprovalStatus.PENDING) {
      await review.mutateAsync({ id: game.id, status })
    } else {
      await changeStatus.mutateAsync({ gameId: game.id, newStatus: status })
    }
  }

  async function decide(game: ReviewedGame, status: GameDecision) {
    const isApproval = status === ApprovalStatus.APPROVED
    if (!isApproval) {
      const confirmed = await confirm({
        title: 'Reject this game?',
        description: `Visitors do not see ${game.title}. You can still approve it later.`,
        confirmText: 'Reject game',
        confirmVariant: 'danger',
      })
      if (!confirmed) return false
    }
    const succeeded = await runWithToast(
      async () => {
        await submit(game, status)
        return `${game.title} ${isApproval ? 'approved' : 'rejected'}.`
      },
      `Failed to ${isApproval ? 'approve' : 'reject'} the game`,
    )
    await refresh()
    return succeeded
  }

  return { decide, submit, refresh, isDeciding: review.isPending || changeStatus.isPending }
}
