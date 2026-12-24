import { cn } from '@/lib/utils'

interface Props {
  onClick: (value: string) => void
  value?: string
  label: string
  isSelected: boolean
}

export function ModalCommonButton(props: Props) {
  return (
    <button
      type="button"
      aria-label={`Select ${props.label}`}
      aria-pressed={props.isSelected}
      onClick={() => props.onClick(props.value ?? props.label)}
      className={cn(
        'cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
        props.isSelected ? 'bg-fill text-on-fill' : 'bg-well text-soft hover:text-ink',
      )}
    >
      {props.label}
    </button>
  )
}
