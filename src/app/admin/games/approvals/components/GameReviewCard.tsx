import { Copy, ExternalLink, Pencil } from 'lucide-react'
import { AdminUserLink } from '@/app/admin/components/AdminUserLink'
import { DecisionBar, type DecisionBarState, type ReviewedGame } from '@/app/admin/components/queue'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { GameImageViewer } from '@/app/admin/games/components/GameImageViewer'
import { PlainDetails, StatusBadge } from '@/components/admin'
import {
  ActionMenuItem,
  ActionMenuLink,
  Badge,
  Card,
  DetailRow,
  LocalizedDate,
} from '@/components/ui'
import { getTgdbGameId } from '@/schemas/gameMetadata'
import { copyToClipboard } from '@/utils/copyToClipboard'
import { SimilarGames } from './SimilarGames'

interface Props {
  game: ReviewedGame
  canEdit: boolean
  bar: DecisionBarState
}

export function GameReviewCard(props: Props) {
  const { game } = props
  const { submitter } = game
  const tgdbGameId = getTgdbGameId(game)

  return (
    <Card className="flex flex-col duration-220 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="mr-auto text-section wrap-anywhere">{game.title}</h2>
        {game.isErotic && <Badge variant="danger">18+</Badge>}
        <StatusBadge status={game.status} />
      </div>
      <DecisionBar title={game.title} status={game.status} bar={props.bar}>
        {props.canEdit && (
          <ActionMenuLink
            icon={Pencil}
            label="Edit game"
            href={`${ADMIN_ROUTES.GAMES}/${game.id}`}
          />
        )}
        <ActionMenuLink
          icon={ExternalLink}
          label="View game"
          href={`/games/${game.id}`}
          target="_blank"
        />
        <ActionMenuItem
          icon={Copy}
          label="Copy ID"
          onSelect={() => copyToClipboard(game.id, 'game ID')}
        />
        {submitter && (
          <ActionMenuItem
            icon={Copy}
            label="Copy user ID"
            onSelect={() => copyToClipboard(submitter.id, 'user ID')}
          />
        )}
      </DecisionBar>
      <div className="mt-4">
        <GameImageViewer game={game} />
      </div>
      <PlainDetails className="mt-3">
        <DetailRow label="System">{game.system.name}</DetailRow>
        <DetailRow label="Added by">
          <AdminUserLink user={submitter} />
          {submitter?.email && <span className="block text-sm text-soft">{submitter.email}</span>}
        </DetailRow>
        {game.submittedAt && (
          <DetailRow label="Submitted">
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
      <SimilarGames game={game} />
    </Card>
  )
}
