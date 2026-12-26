import { ChevronRight, X } from 'lucide-react'
import { useRef } from 'react'
import { Skeleton } from '@/components/ui'
import { cn } from '@/lib/utils'

interface Props {
  name: string
  value: string | null
  isPending?: boolean
  /** The filter limits the results. */
  isSet?: boolean
  isOpen?: boolean
  /** The value explains what to do first instead of naming a choice. */
  isHint?: boolean
  onOpen: (row: HTMLElement) => void
  onClear: () => void
}

export function FilterRow(props: Props) {
  const { name, isSet, isOpen } = props
  const openButtonRef = useRef<HTMLButtonElement>(null)

  return (
    <div
      className={cn(
        'flex items-center first:rounded-t-[inherit] last:rounded-b-[inherit]',
        isOpen && 'pressed-row',
      )}
    >
      <button
        ref={openButtonRef}
        type="button"
        aria-expanded={isOpen ?? false}
        onClick={(event) => props.onOpen(event.currentTarget)}
        className="flex min-w-0 flex-1 cursor-pointer items-center py-2 pl-5 text-left focus-visible:-outline-offset-3"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm leading-5 text-soft">{name}</span>
          {props.isPending ? (
            <Skeleton className="my-1 h-3.5 w-1/2" />
          ) : (
            <span
              title={isSet ? (props.value ?? undefined) : undefined}
              className={cn(
                'block truncate leading-5.5 font-semibold',
                (isSet || isOpen) && 'text-accent',
                props.isHint && 'font-medium text-soft',
              )}
            >
              {props.value}
            </span>
          )}
        </span>
        {!isSet && (
          <span className="-my-2 grid size-11.5 shrink-0 place-items-center text-soft">
            <ChevronRight aria-hidden className="size-4.5" />
          </span>
        )}
      </button>
      {isSet && (
        <button
          type="button"
          aria-label={`Clear ${name}`}
          onClick={() => {
            openButtonRef.current?.focus()
            props.onClear()
          }}
          className="grid size-11.5 shrink-0 cursor-pointer place-items-center rounded-control hover:text-accent focus-visible:-outline-offset-3"
        >
          <X aria-hidden className="size-4.5" />
        </button>
      )}
    </div>
  )
}
