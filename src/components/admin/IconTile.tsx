import { type LucideIcon } from 'lucide-react'

interface Props {
  icon: LucideIcon
}

export function IconTile(props: Props) {
  const Icon = props.icon
  return (
    <span className="grid size-10.5 shrink-0 place-items-center rounded-xl bg-well text-soft shadow-sunken">
      <Icon aria-hidden className="size-5" strokeWidth={1.9} />
    </span>
  )
}
