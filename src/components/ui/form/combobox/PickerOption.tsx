import { Check } from 'lucide-react'
import { type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { PickerPicture } from './PickerPicture'
import { type OptionPicture } from './types'

interface Props {
  id: string
  name: string
  description?: string
  detail?: string | null
  picture?: OptionPicture
  sample?: ReactNode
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
  const detailId = `${props.id}-detail`

  return (
    <div
      id={props.id}
      role="option"
      aria-labelledby={nameId}
      aria-describedby={props.description ? descriptionId : props.detail ? detailId : undefined}
      aria-selected={props.isSelected}
      aria-posinset={props.position}
      aria-setsize={props.total}
      // Keeps the focus, and the keyboard on phones, where it was.
      onMouseDown={(event) => event.preventDefault()}
      onMouseMove={props.isActive ? undefined : props.onHover}
      onClick={props.onPick}
      className={cn(
        'flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-[0.9375rem] leading-5 font-medium select-none [content-visibility:auto] max-sm:min-h-12 max-sm:text-base max-sm:leading-5 pointer-coarse:min-h-12 pointer-coarse:text-base pointer-coarse:leading-5',
        props.description
          ? '[contain-intrinsic-size:auto_2.375rem]'
          : '[contain-intrinsic-size:auto_1.5rem]',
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
      {props.sample}
      <span className="min-w-0 flex-1 break-words">
        <span id={nameId} className="block">
          {props.name}
        </span>
        {props.description && (
          <span id={descriptionId} className="block text-sm leading-4.5 font-normal text-soft">
            {props.description}
          </span>
        )}
      </span>
      {props.detail && (
        <span
          id={detailId}
          className="max-w-1/2 text-right text-sm leading-4.5 font-normal text-soft"
        >
          {props.detail}
        </span>
      )}
      {!props.multiple && (
        <span aria-hidden className="size-4 shrink-0">
          {props.isSelected && <Check className="size-4" strokeWidth={2.5} />}
        </span>
      )}
    </div>
  )
}
