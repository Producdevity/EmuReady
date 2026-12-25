'use client'

import { Ellipsis } from 'lucide-react'
import { type KeyboardEvent, type ReactNode, useRef } from 'react'
import { Button, type ButtonProps } from '@/components/ui/Button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/Popover'

interface Props extends Pick<ButtonProps, 'variant' | 'size' | 'className'> {
  /** Names the button and the menu. */
  label: string
  children: ReactNode
}

export function ActionMenu(props: Props) {
  const trigger = useRef<HTMLButtonElement>(null)

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          ref={trigger}
          variant={props.variant ?? 'secondary'}
          size={props.size ?? 'icon'}
          className={props.className}
          aria-label={props.label}
          title={props.label}
        >
          <Ellipsis aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        aria-label={props.label}
        className="w-64 p-2"
        // A dialog opened by an item gives the focus back to where it was, and the item is gone by then.
        onClick={() => trigger.current?.focus()}
        onKeyDown={moveWithArrows}
      >
        {props.children}
      </PopoverContent>
    </Popover>
  )
}

function moveWithArrows(event: KeyboardEvent<HTMLDivElement>) {
  const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
  if (step === 0) return
  event.preventDefault()
  const items = [...event.currentTarget.querySelectorAll<HTMLElement>('a, button:enabled')]
  const current = items.findIndex((item) => item === document.activeElement)
  items.at((current + step) % items.length)?.focus()
}
