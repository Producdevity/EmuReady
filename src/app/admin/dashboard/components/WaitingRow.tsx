import { ChevronRight, type LucideIcon } from 'lucide-react'
import { IconTile, ListRow } from '@/components/ui'
import { useLocalizedDate } from '@/utils/date'

interface Props {
  href: string
  title: string
  icon: LucideIcon
  count: number | undefined
  oldest: { createdAt: Date | null; user: { name: string | null } | null } | undefined
  riskCount?: number
  hasError: boolean
}

export function WaitingRow(props: Props) {
  const { formatTimeAgo } = useLocalizedDate()
  const { oldest } = props
  const facts = [
    oldest?.createdAt &&
      `Oldest: ${[formatTimeAgo(oldest.createdAt), oldest.user?.name && `by ${oldest.user.name}`].filter(Boolean).join(', ')}.`,
    props.riskCount ? `${props.riskCount.toLocaleString('en')} with a risk warning.` : undefined,
  ].filter(Boolean)
  const detail = props.hasError
    ? 'Could not be loaded'
    : props.count === 0
      ? 'Nothing is waiting.'
      : facts.join(' ')

  return (
    <ListRow
      href={props.href}
      title={props.title}
      detail={<span className="block min-h-5 max-sm:min-h-10">{detail}</span>}
      leading={<IconTile icon={props.icon} />}
      trailing={
        <>
          <span className="text-xl font-semibold tabular-nums">
            {props.count?.toLocaleString('en') ?? (props.hasError ? '?' : '...')}
          </span>
          <ChevronRight aria-hidden className="size-5" />
        </>
      }
    />
  )
}
