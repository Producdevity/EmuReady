import Link from 'next/link'
import { ImageRenderer } from '@/components/ui'
import getGameImageUrl from '@/utils/images/getGameImageUrl'
import { type ManagedReport } from './ManageReportsAdminPage'

interface Props {
  report: ManagedReport
}

export function GameCell(props: Props) {
  return (
    <div className="flex items-center">
      <div className="flex-shrink-0 h-16 w-20 flex justify-center items-center">
        <ImageRenderer
          src={getGameImageUrl(props.report.game)}
          alt={props.report.game.title}
          width={80}
          height={64}
          className="rounded-md object-contain max-h-16 max-w-20"
          unoptimized
        />
      </div>
      <div className="ml-4 flex-1 min-w-0">
        <Link
          href={`/games/${props.report.game.id}`}
          className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline"
        >
          {props.report.game.title}
        </Link>
        <p className="text-sm text-gray-500 dark:text-gray-400 truncate">
          ID: {props.report.id.slice(0, 8)}...
        </p>
      </div>
    </div>
  )
}
