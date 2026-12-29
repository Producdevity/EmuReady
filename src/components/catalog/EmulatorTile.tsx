import Link from 'next/link'
import { EmulatorLogo } from '@/components/icons'
import { keySurfaceClassName, pressMotionClassName } from '@/components/ui/key-surface'
import { cn } from '@/lib/utils'
import { getSystemsLabel } from '@/utils/systems-label'

interface Props {
  emulator: { name: string; logo: string | null }
  href: string
  systems: readonly string[]
  reportCount: number
  onClick?: () => void
}

export function EmulatorTile(props: Props) {
  const { emulator } = props

  return (
    <Link
      href={props.href}
      onClick={props.onClick}
      className={cn(
        keySurfaceClassName,
        pressMotionClassName,
        'flex h-full min-h-19 items-center gap-3.5 rounded-list px-4 py-3 large-text:flex-wrap',
      )}
    >
      <EmulatorLogo name={emulator.name} logo={emulator.logo} />
      <span className="min-w-0 flex-1 large-text:min-w-2/3">
        <span className="block font-semibold wrap-anywhere">{emulator.name}</span>
        <span className="line-clamp-2 text-sm text-soft">{getSystemsLabel(props.systems)}</span>
      </span>
      {props.reportCount === 0 ? (
        <span className="text-sm text-soft">No reports</span>
      ) : (
        <span className="text-soft tabular-nums">
          {props.reportCount.toLocaleString('en')}
          <span className="sr-only"> reports</span>
        </span>
      )}
    </Link>
  )
}
