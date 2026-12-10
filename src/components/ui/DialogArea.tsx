import { type ReactNode, type Ref } from 'react'
import { useVisibleViewport } from '@/hooks/useVisibleViewport'
import { cn } from '@/lib/utils'

interface Props {
  ref?: Ref<HTMLDivElement>
  className?: string
  children: ReactNode
}

/** Keeps a dialog inside the part of the screen that the on-screen keyboard leaves visible. */
export function DialogArea({ ref, ...props }: Props) {
  const viewport = useVisibleViewport()

  return (
    <div
      ref={ref}
      style={{ height: viewport.height, top: viewport.top }}
      className={cn(
        'absolute inset-x-0 flex items-center justify-center px-4 py-6',
        props.className,
      )}
    >
      {props.children}
    </div>
  )
}
