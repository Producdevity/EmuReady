import { X } from 'lucide-react'
import { type ReactNode, useEffect, useId, useRef } from 'react'
import { Button } from '@/components/ui'
import { keepHeight } from '@/components/ui/keepHeight'
import { useArrowFocus } from '@/hooks/useArrowFocus'

interface Props {
  title: string
  onClose: () => void
  /** Fields that stay in place while the options scroll. */
  controls?: ReactNode
  children: ReactNode
}

/** Covers the filter column on a wide screen and fills the filter sheet on a phone. */
export function PanelFrame(props: Props) {
  const titleId = useId()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  useArrowFocus(bodyRef, 'button, input[type="checkbox"]')

  useEffect(() => headingRef.current?.focus({ preventScroll: true }), [props.title])

  return (
    <section
      ref={keepHeight}
      aria-labelledby={titleId}
      className="flex min-h-0 flex-col overflow-hidden rounded-card bg-card-face max-h-full min-h-[min(var(--kept-height,0px),100%)] shadow-floating max-desk:h-full"
    >
      <header className="grid shrink-0 grid-cols-1 gap-3.5 px-4 pt-4 pb-3">
        <div className="flex items-center justify-between gap-3">
          <h2 ref={headingRef} id={titleId} tabIndex={-1} className="text-section outline-none">
            {props.title}
          </h2>
          <Button
            variant="secondary"
            size="sm"
            aria-label={`Close ${props.title}`}
            onClick={props.onClose}
            className="w-10 px-0 max-desk:size-11"
          >
            <X aria-hidden />
          </Button>
        </div>
        {props.controls}
      </header>
      <div
        ref={bodyRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain scrollbar-native-thin pb-3"
      >
        {props.children}
      </div>
    </section>
  )
}
