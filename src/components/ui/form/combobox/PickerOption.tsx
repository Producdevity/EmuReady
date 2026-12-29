import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import { PickerPicture } from './PickerPicture'
import { type OptionPicture } from './types'

interface Props {
  id: string
  name: string
  description?: string
  picture?: OptionPicture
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
        'flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-[0.9375rem] font-medium select-none [contain-intrinsic-size:auto_2.5rem] [content-visibility:auto] max-sm:min-h-12 max-sm:text-base pointer-coarse:min-h-12 pointer-coarse:text-base',
        props.isActive && 'bg-accent-soft',
        props.isSelected && 'text-accent',
      )}
    >
      {props.multiple && (
        <span
          aria-hidden
          className={cn(
            'flex size-5 shrink-0 items-center justify-center rounded-[0.4375rem]',
            props.isSelected
              ? 'bg-fill text-on-fill'
              : 'border-[1.5px] border-control-edge bg-well shadow-sunken',
          )}
        >
          {props.isSelected && <Check className="size-3" strokeWidth={3} />}
        </span>
      )}
      {props.picture && <PickerPicture name={props.name} picture={props.picture} />}
      <span id={nameId} className="min-w-0 flex-1 break-words">
        {props.name}
      </span>
      {props.description && (
        <span
          id={descriptionId}
          className="max-w-1/2 text-right text-sm font-normal break-words text-soft"
        >
          {props.description}
        </span>
      )}
      {!props.multiple && (
        <Check
          aria-hidden
          className={cn('size-4 shrink-0', !props.isSelected && 'invisible')}
          strokeWidth={2.5}
        />
      )}
    </div>
  )
}
