'use client'

import Link from 'next/link'
import { Button, LocalizedDate, useConfirmDialog } from '@/components/ui'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus } from '@orm'
import { type Game, type Viewer } from './game'

interface Props {
  game: Game
  viewer: Viewer | null | undefined
}

export function GameReviewBar(props: Props) {
  const { game, viewer } = props
  const confirm = useConfirmDialog()
  const utils = api.useUtils()
  const review = api.games.approveGame.useMutation({
    onSuccess: async (reviewed) => {
      toast.success(reviewed.status === ApprovalStatus.APPROVED ? 'Game approved' : 'Game rejected')
      await Promise.all([
        utils.games.byId.invalidate({ id: game.id }),
        utils.games.get.invalidate(),
        utils.games.stats.invalidate(),
        utils.games.getPendingGames.invalidate(),
      ])
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const canReview = hasPermission(viewer?.permissions, PERMISSIONS.APPROVE_GAMES)
  const isOwner = viewer && game.submittedBy === viewer.id
  if (!canReview && !isOwner) return null

  async function handleReject() {
    const isConfirmed = await confirm({
      title: 'Reject this game?',
      description: `${game.title} will not appear on EmuReady.`,
      confirmText: 'Reject',
      confirmVariant: 'danger',
    })
    if (isConfirmed) review.mutate({ id: game.id, status: ApprovalStatus.REJECTED })
  }

  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-card bg-card-face px-4.5 py-3.5 shadow-raised">
      <p>
        {'This game waits for review. Added by '}
        {game.submitter ? (
          <Link
            href={`/users/${game.submitter.id}`}
            className="relative touch-area font-semibold text-accent hover:underline"
          >
            {game.submitter.name ?? 'Anonymous'}
          </Link>
        ) : (
          'Anonymous'
        )}
        {game.submittedAt && (
          <>
            {' on '}
            <LocalizedDate date={game.submittedAt} format="date" />
          </>
        )}
        .
      </p>
      {canReview && (
        <div className="flex gap-3">
          <Button
            variant="secondary"
            size="sm"
            className="text-danger"
            disabled={review.isPending}
            onClick={() => void handleReject()}
          >
            Reject
          </Button>
          <Button
            size="sm"
            isLoading={review.isPending}
            onClick={() => review.mutate({ id: game.id, status: ApprovalStatus.APPROVED })}
          >
            Approve
          </Button>
        </div>
      )}
    </div>
  )
}
