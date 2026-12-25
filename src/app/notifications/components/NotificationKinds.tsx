import { List, ListRow, Select } from '@/components/ui'
import { type RouterOutput } from '@/types/trpc'
import { NotificationCategory } from '@orm'

const KINDS = [
  { value: 'all', label: 'All' },
  { value: NotificationCategory.ENGAGEMENT, label: 'Votes and comments' },
  { value: NotificationCategory.CONTENT, label: 'New reports' },
  { value: NotificationCategory.SYSTEM, label: 'EmuReady' },
  { value: NotificationCategory.MODERATION, label: 'Moderation' },
  { value: NotificationCategory.SOCIAL, label: 'People' },
] as const

export type NotificationKind = (typeof KINDS)[number]['value']

export function findNotificationKind(value: string | null): NotificationKind {
  return KINDS.find((kind) => kind.value === value)?.value ?? 'all'
}

interface Props {
  stats: RouterOutput['notifications']['getNotificationStats'] | undefined
  value: NotificationKind
  onChange: (kind: NotificationKind) => void
}

export function NotificationKinds(props: Props) {
  const { stats } = props

  function getCount(kind: NotificationKind) {
    if (!stats) return null
    return kind === 'all' ? stats.total : (stats.byCategory[kind] ?? 0)
  }

  return (
    <>
      <section aria-label="Kinds of notifications" className="max-desk:hidden">
        <List>
          {KINDS.map((kind) => (
            <ListRow
              key={kind.value}
              title={kind.label}
              trailing={<span className="text-soft tabular-nums">{getCount(kind.value)}</span>}
              isSelected={props.value === kind.value}
              onClick={() => props.onChange(kind.value)}
            />
          ))}
        </List>
      </section>
      <Select
        label="Kind of notifications"
        hideLabel
        options={KINDS.map((kind) => {
          const count = getCount(kind.value)
          return {
            value: kind.value,
            label: count === null ? kind.label : `${kind.label}, ${count.toLocaleString('en')}`,
          }
        })}
        value={props.value}
        onChange={props.onChange}
        className="desk:hidden"
      />
    </>
  )
}
