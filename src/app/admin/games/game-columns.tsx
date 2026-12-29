import { AdminUserLink } from '@/app/admin/components/AdminUserLink'
import { GameCover } from '@/app/admin/components/GameCover'
import { type AdminColumn, type AdminTitleColumn, StatusBadge } from '@/components/admin'
import { Badge, LocalizedDate } from '@/components/ui'
import { type RouterOutput } from '@/types/trpc'
import { reportCount } from '@/utils/report-count'
import { getGameImages } from './components/game-images'

export type ListedGame = RouterOutput['games']['get']['games'][number]

const IMAGES_PER_GAME = 3

export function getGameTitleColumn(
  getHref: (game: ListedGame) => string,
): AdminTitleColumn<ListedGame> {
  return {
    key: 'game',
    label: 'Game',
    width: 15,
    grow: 1.6,
    sortField: 'title',
    getTitle: (game) => ({
      title: game.title,
      leading: <GameCover game={game} />,
      href: getHref(game),
    }),
  }
}

export const GAME_COLUMNS: AdminColumn<ListedGame>[] = [
  {
    key: 'system',
    label: 'System',
    width: 9,
    grow: 0.8,
    sortField: 'system.name',
    inRow: 'detail',
    render: (game) => game.system.name,
  },
  {
    key: 'listings',
    label: 'Reports',
    width: 6,
    sortField: 'listingsCount',
    render: (game) => reportCount(game._count).toLocaleString('en'),
  },
  {
    key: 'handheldReports',
    label: 'Handheld',
    width: 6,
    render: (game) => game._count.listings.toLocaleString('en'),
  },
  {
    key: 'pcReports',
    label: 'PC',
    width: 4,
    render: (game) => game._count.pcListings.toLocaleString('en'),
  },
  {
    key: 'images',
    label: 'Images',
    width: 5,
    render: (game) => (
      <span
        title={getGameImages(game)
          .map((image) => image.label)
          .join(', ')}
      >
        {`${getGameImages(game).length} of ${IMAGES_PER_GAME}`}
      </span>
    ),
  },
  {
    key: 'status',
    label: 'Status',
    width: 6.5,
    sortField: 'status',
    inRow: 'trailing',
    render: (game) => <StatusBadge status={game.status} />,
  },
  {
    key: 'erotic',
    label: '18+',
    width: 4,
    isOptional: true,
    render: (game) => game.isErotic && <Badge>18+</Badge>,
  },
  {
    key: 'submitter',
    label: 'Added by',
    width: 7,
    grow: 0.6,
    isOptional: true,
    render: (game) => game.submitter && <AdminUserLink user={game.submitter} />,
  },
  {
    key: 'submittedAt',
    label: 'Added',
    width: 7,
    sortField: 'submittedAt',
    isOptional: true,
    render: (game) => game.submittedAt && <LocalizedDate date={game.submittedAt} format="date" />,
  },
]
