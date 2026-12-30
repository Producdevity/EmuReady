import Link from 'next/link'
import { EmulatorLogo } from '@/components/icons'
import { keySurfaceClassName, pressMotionClassName } from '@/components/ui/key-surface'
import { cn } from '@/lib/utils'
import { getSystemsLabel } from '@/utils/systems-label'
import { breakAfterSlash } from '@/utils/text'

interface Props {
  emulator: { name: string; logo: string | null }
  href: string
  systems: readonly string[]
  note?: string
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
        'flex min-h-19 flex-1 items-start gap-3.5 rounded-list px-4 py-4 large-text:flex-wrap',
      )}
    >
      <EmulatorLogo name={emulator.name} logo={emulator.logo} />
      <span className="min-w-0 flex-1 large-text:min-w-2/3">
        <span className="block leading-5.5 font-semibold wrap-anywhere">
          {breakAfterSlash(emulator.name)}
        </span>
        <span className="line-clamp-2 text-sm text-soft">{getSystemsLabel(props.systems)}</span>
      </span>
      {props.note && <span className="self-center text-sm text-soft">{props.note}</span>}
    </Link>
  )
}
