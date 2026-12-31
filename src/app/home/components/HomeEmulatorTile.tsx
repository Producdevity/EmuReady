import Link from 'next/link'
import { EmulatorLogo } from '@/components/icons'
import { keySurfaceClassName, pressMotionClassName } from '@/components/ui/key-surface'
import { trackEvent } from '@/lib/analytics'
import { cn } from '@/lib/utils'
import { type RouterOutput } from '@/types/trpc'
import { emulatorHref } from '@/utils/catalog-address'
import { reportCount } from '@/utils/report-count'
import { getShortSystemName, getSystemsLabel } from '@/utils/systems-label'
import { breakAfterSlash, pluralize } from '@/utils/text'
import { HomeCount } from './HomeCount'

interface Props {
  emulator: RouterOutput['emulators']['trending'][number]
}

export function HomeEmulatorTile(props: Props) {
  const { emulator } = props
  const count = reportCount(emulator._count)

  return (
    <Link
      href={emulatorHref(emulator)}
      onClick={() =>
        trackEvent('select_content', {
          content_type: 'emulator',
          item_id: emulator.id,
          content_source: 'home_popular_emulators',
        })
      }
      className={cn(
        keySurfaceClassName,
        pressMotionClassName,
        'flex h-full flex-col items-center rounded-list px-2.5 py-5 text-center text-sm leading-4.5',
      )}
    >
      <EmulatorLogo name={emulator.name} logo={emulator.logo} size="lg" />
      <span className="mt-3 max-w-full text-base leading-5 font-semibold wrap-anywhere">
        {breakAfterSlash(emulator.name)}
      </span>
      <span className="mt-0.5 mb-2.5 text-balance text-soft">
        {getSystemsLabel(emulator.systems.map(getShortSystemName))}
      </span>
      <span className="mt-auto">
        <HomeCount count={count} unit={pluralize('report', count)} />
      </span>
    </Link>
  )
}
