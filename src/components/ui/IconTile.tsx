import { type LucideIcon } from 'lucide-react'

interface Props {
  icon: LucideIcon
}

/** The icon at the start of a row. */
export function IconTile(props: Props) {
  return (
    <span className="grid size-10.5 shrink-0 place-items-center rounded-lg bg-well text-soft shadow-sunken">
      <props.icon aria-hidden className="size-4.5" />
    </span>
  )
}
