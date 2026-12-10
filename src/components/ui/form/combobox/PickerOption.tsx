import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

interface Props {
  id: string
  name: string
  description?: string
  position: number
  /** -1 while more options can be loaded. */
  total: number
  isActive: boolean
  isSelected: boolean
  multiple?: boolean
  onHover: () => void
  onPick: () => void
}

export function PickerOption(props: Props) {
  const nameId = `${props.id}-name`
  const descriptionId = `${props.id}-description`

  return (
    <div
      id={props.id}
      role="option"
      aria-labelledby={nameId}
      aria-describedby={props.description ? descriptionId : undefined}
      aria-selected={props.isSelected}
      aria-posinset={props.position}
      aria-setsize={props.total}
      // Keeps the focus, and the keyboard on phones, where it was.
      onMouseDown={(event) => event.preventDefault()}
      onMouseMove={props.isActive ? undefined : props.onHover}
      onClick={props.onPick}
      className={cn(
        'flex min-h-9 cursor-pointer items-center gap-3 rounded-lg px-3 py-1.5 text-sm select-none [contain-intrinsic-size:auto_2.25rem] [content-visibility:auto] max-sm:min-h-12 max-sm:text-base pointer-coarse:min-h-12 pointer-coarse:text-base',
        props.isActive && 'bg-gray-100 dark:bg-gray-700',
        props.isSelected && 'font-medium text-blue-700 dark:text-blue-300',
      )}
    >
      {props.multiple && (
        <span
          aria-hidden
          className={cn(
            'flex size-4 shrink-0 items-center justify-center rounded border',
            props.isSelected
              ? 'border-blue-600 bg-blue-600 text-white'
              : 'border-gray-400 dark:border-gray-500',
          )}
        >
          {props.isSelected && <Check className="size-3" strokeWidth={3} />}
        </span>
      )}
      <span id={nameId} className="min-w-0 flex-1 break-words">
        {props.name}
      </span>
      {props.description && (
        <span
          id={descriptionId}
          className="max-w-1/2 text-right text-sm font-normal break-words text-gray-500 dark:text-gray-400"
        >
          {props.description}
        </span>
      )}
      {!props.multiple && props.isSelected && (
        <Check aria-hidden className="size-4 shrink-0 text-blue-600 dark:text-blue-400" />
      )}
    </div>
  )
}
