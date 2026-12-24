import { Monitor, GamepadIcon } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { SystemIcon } from '@/components/icons'
import { PerformanceBadge, Badge, LocalizedDate } from '@/components/ui'
import { reportHref } from '@/data/report-kinds'
import { cn } from '@/lib/utils'
import { type RouterOutput } from '@/types/trpc'

type FeedItem = RouterOutput['social']['getActivityFeed']['items'][number]

interface Props {
  item: FeedItem
}

export function FeedCard(props: Props) {
  const isPC = props.item.type === 'pcListing'
  const href = reportHref(isPC ? 'pc' : 'handheld', props.item.data.id)

  return (
    <div
      className={cn(
        'group relative block rounded-2xl border p-5 transition-all duration-300',
        'border-gray-200 bg-white hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-lg',
        'dark:border-gray-700 dark:bg-gray-800 dark:hover:border-blue-600',
      )}
    >
      <Link
        href={href}
        className="absolute inset-0 z-0 rounded-2xl"
        aria-label={props.item.data.game?.title ?? 'View report'}
      />
      <div className="relative z-[1] pointer-events-none flex items-start gap-4">
        <div className="relative flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl bg-gray-100 shadow-sm dark:bg-gray-700">
          {props.item.data.game?.system?.key ? (
            <SystemIcon
              systemKey={props.item.data.game.system.key}
              name={props.item.data.game.system.name}
              size="md"
            />
          ) : (
            <div
              className={cn(
                'flex h-full w-full items-center justify-center rounded-xl text-white',
                isPC
                  ? 'bg-gradient-to-br from-purple-500 to-blue-600'
                  : 'bg-gradient-to-br from-blue-500 to-purple-600',
              )}
            >
              {isPC ? <Monitor className="h-5 w-5" /> : <GamepadIcon className="h-5 w-5" />}
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="truncate font-semibold text-gray-900 group-hover:text-blue-600 dark:text-white dark:group-hover:text-blue-400">
                {props.item.data.game?.title}
              </h3>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                {props.item.type === 'listing' ? (
                  <>
                    {props.item.data.device.brand?.name} {props.item.data.device.modelName}
                  </>
                ) : (
                  <>
                    <span>
                      {props.item.data.cpu.brand?.name} {props.item.data.cpu.modelName}
                    </span>
                    {props.item.data.gpu && (
                      <span>
                        {' · '}
                        {props.item.data.gpu.brand?.name} {props.item.data.gpu.modelName}
                      </span>
                    )}
                  </>
                )}
              </p>
            </div>
            {props.item.data.performance ? (
              <PerformanceBadge
                rank={props.item.data.performance.rank}
                label={props.item.data.performance.label}
                description={props.item.data.performance.description}
                pill
                className="hidden shrink-0 sm:block"
              />
            ) : null}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Badge variant={isPC ? 'info' : 'primary'} size="sm" pill>
              {isPC ? 'PC' : 'Handheld'}
            </Badge>
            {props.item.data.emulator?.name ? (
              <Badge variant="default" size="sm" pill>
                {props.item.data.emulator.name}
              </Badge>
            ) : null}
            <span className="inline-flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
              {props.item.data.author?.profileImage && (
                <Image
                  src={props.item.data.author.profileImage}
                  alt=""
                  width={16}
                  height={16}
                  className="rounded-full object-cover"
                  unoptimized
                />
              )}
              <span>by</span>
              {props.item.data.author ? (
                <Link
                  href={`/users/${props.item.data.author.id}`}
                  className="pointer-events-auto font-medium text-blue-600 hover:underline dark:text-blue-400"
                >
                  {props.item.data.author.name || 'Anonymous'}
                </Link>
              ) : (
                <span>Anonymous</span>
              )}
            </span>
            <span className="text-xs text-gray-400 dark:text-gray-500">
              <LocalizedDate date={props.item.data.createdAt} format="timeAgo" />
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
