import { Check, Copy, ExternalLink, Pencil, X } from 'lucide-react'
import Link from 'next/link'
import { AdminUserLink } from '@/app/admin/components/AdminUserLink'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { GameImageViewer } from '@/app/admin/games/components/GameImageViewer'
import { PlainDetails, StatusBadge } from '@/components/admin'
import { Badge, Button, Card, DetailRow, LocalizedDate } from '@/components/ui'
import { getTgdbGameId } from '@/schemas/gameMetadata'
import { copyToClipboard } from '@/utils/copyToClipboard'
import { ApprovalStatus } from '@orm'
import { type ReviewedGame } from './reviewed-game'

interface Props {
  game: ReviewedGame
  canEdit: boolean
  isDeciding: boolean
  onApprove: () => void
  onReject: () => void
}

export function GameReviewCard(props: Props) {
  const { game } = props
  const tgdbGameId = getTgdbGameId(game)

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h2 className="mr-auto text-section wrap-anywhere">{game.title}</h2>
        {game.isErotic && <Badge variant="danger">18+</Badge>}
        <StatusBadge status={game.status} />
      </div>
      <GameImageViewer game={game} />
      <PlainDetails className="mt-3">
        <DetailRow label="System">{game.system.name}</DetailRow>
        <DetailRow label="Added by">
          <AdminUserLink user={game.submitter} />
          {game.submitter?.email && (
            <span className="block text-sm text-soft">{game.submitter.email}</span>
          )}
        </DetailRow>
        {game.submittedAt && (
          <DetailRow label="Sent">
            <LocalizedDate date={game.submittedAt} format="dateTime" />
          </DetailRow>
        )}
        {tgdbGameId !== null && <DetailRow label="TheGamesDB ID">{tgdbGameId}</DetailRow>}
        {game.system.key && (
          <DetailRow label="System key">
            {game.system.tgdbPlatformId
              ? `${game.system.key}, TheGamesDB platform ${game.system.tgdbPlatformId}`
              : game.system.key}
          </DetailRow>
        )}
      </PlainDetails>
      <div className="mt-6 flex flex-wrap gap-3">
        {game.status !== ApprovalStatus.APPROVED && (
          <Button icon={Check} onClick={props.onApprove} isLoading={props.isDeciding}>
            Approve
          </Button>
        )}
        {game.status !== ApprovalStatus.REJECTED && (
          <Button variant="danger" icon={X} onClick={props.onReject} disabled={props.isDeciding}>
            Reject
          </Button>
        )}
        {props.canEdit && (
          <Button asChild variant="secondary" icon={Pencil}>
            <Link href={`${ADMIN_ROUTES.GAMES}/${game.id}`}>Edit</Link>
          </Button>
        )}
        <Button asChild variant="secondary" icon={ExternalLink}>
          <Link href={`/games/${game.id}`} target="_blank">
            View game
          </Link>
        </Button>
        <Button variant="secondary" icon={Copy} onClick={() => copyToClipboard(game.id, 'game ID')}>
          Copy ID
        </Button>
      </div>
    </Card>
  )
}
