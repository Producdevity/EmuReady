import { ChevronLeft } from 'lucide-react'

interface Props {
  label: string
  onClick: () => void
}

export function PanelBackButton(props: Props) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className="flex min-h-11 cursor-pointer items-center gap-2 px-3 font-semibold text-accent hover:underline desk:px-4"
    >
      <ChevronLeft aria-hidden className="size-5" />
      {props.label}
    </button>
  )
}
