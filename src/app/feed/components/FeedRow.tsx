import Link from 'next/link'
import { Cover, LocalizedDate, RatingRail } from '@/components/ui'
import { reportHref } from '@/data/report-kinds'
import { type RouterOutput } from '@/types/trpc'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import { getGameCoverUrl } from '@/utils/images/getGameCoverUrl'

type FeedItem = RouterOutput['social']['getActivityFeed']['items'][number]

interface Props {
  item: FeedItem
  ownDeviceIds: ReadonlySet<string>
}

export function FeedRow(props: Props) {
  const { type, data: report } = props.item
  const hardware =
    props.item.type === 'listing'
      ? brandedName(props.item.data.device)
      : `${brandedName(props.item.data.cpu)}, ${graphicsLabel(props.item.data.gpu)}`
  const isOwnDevice =
    props.item.type === 'listing' && props.ownDeviceIds.has(props.item.data.device.id)

  return (
    <li className="relative flex items-center gap-3 px-4 py-3 first:rounded-t-[inherit] last:rounded-b-[inherit] hover:bg-accent/5 desk:gap-3.5 desk:px-5">
      <Cover title={report.game.title} src={getGameCoverUrl(report.game)} size="sm" />
      {/* The author comes first on screen, the report is what the row opens. */}
      <div className="flex min-w-0 flex-1 flex-col">
        <Link
          href={reportHref(type === 'listing' ? 'handheld' : 'pc', report.id)}
          className="order-2 font-semibold wrap-anywhere after:absolute after:inset-0"
        >
          {report.game.title}
        </Link>
        <p className="order-1 text-sm text-soft">
          {report.author ? (
            <Link
              href={`/users/${report.author.id}`}
              className="relative z-10 -my-1 inline-block py-1 hover:underline"
            >
              {report.author.name ?? 'Anonymous'}
            </Link>
          ) : (
            'Anonymous'
          )}
          {', '}
          <LocalizedDate date={report.createdAt} format="timeOfDay" />
        </p>
        <p className="order-3 text-sm wrap-anywhere text-soft">
          <span>{hardware}</span>
          {isOwnDevice && <span className="font-semibold text-accent"> My device</span>}
          <span>, {report.emulator.name}</span>
        </p>
      </div>
      <div className="w-22 shrink-0">
        <p title={report.performance.description ?? undefined} className="font-semibold">
          {report.performance.label}
        </p>
        <RatingRail rank={report.performance.rank} className="mt-0.5" />
      </div>
    </li>
  )
}
