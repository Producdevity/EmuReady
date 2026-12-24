import { X } from 'lucide-react'
import { type ReactNode, useEffect, useId, useRef } from 'react'
import { Button } from '@/components/ui'

interface Props {
  title: string
  onClose: () => void
  /** Fields that stay in place while the options scroll. */
  controls?: ReactNode
  children: ReactNode
}

/** Stands beside the results on a wide screen and fills the filter sheet on a phone. */
export function PanelFrame(props: Props) {
  const titleId = useId()
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => headingRef.current?.focus({ preventScroll: true }), [props.title])

  return (
    <section
      aria-labelledby={titleId}
      className="flex min-h-0 flex-col overflow-hidden rounded-card bg-card-face shadow-floating max-desk:h-full desk:sticky desk:top-[calc(var(--header-height)+1rem)] desk:max-h-[calc(100dvh-var(--header-height)-2.25rem)]"
    >
      <header className="grid shrink-0 gap-3.5 px-4 pt-4 pb-3 desk:px-5">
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
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain scrollbar-native-thin pb-3">
        {props.children}
      </div>
    </section>
  )
}
