import { ChevronLeft, ChevronRight } from 'lucide-react'
import { type ReactNode, useEffect, useRef } from 'react'
import { Button } from '@/components/ui'
import { WIDE_QUERY } from '@/data/breakpoints'
import { cn } from '@/lib/utils'

export interface SplitViewSteps {
  text: string
  onPrevious?: () => void
  onNext?: () => void
}

interface Props {
  list: ReactNode
  detail: ReactNode
  detailId: string | undefined
  openId: string | null
  onBack: () => void
  backLabel: string
  steps?: SplitViewSteps
}

export function SplitView(props: Props) {
  const isOpen = props.openId !== null
  const detailRef = useRef<HTMLDivElement>(null)
  const shownId = useRef(props.detailId)

  useEffect(() => {
    if (!props.openId || window.matchMedia(WIDE_QUERY).matches) return
    window.scrollTo({ top: 0 })
    detailRef.current?.focus()
  }, [props.openId])

  useEffect(() => {
    if (shownId.current === props.detailId) return
    const isFocusLost = shownId.current !== undefined && document.activeElement === document.body
    shownId.current = props.detailId
    if (!detailRef.current || !window.matchMedia(WIDE_QUERY).matches) return
    detailRef.current.scrollTop = 0
    if (isFocusLost) detailRef.current.focus({ preventScroll: true })
  }, [props.detailId])

  return (
    <div className="grid grid-cols-1 items-start gap-7 desk:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className={cn('min-w-0', isOpen && 'max-desk:hidden')}>{props.list}</div>
      <div
        ref={detailRef}
        data-bottom-bar={isOpen && props.steps ? true : undefined}
        tabIndex={-1}
        className={cn(
          'min-w-0 scrollbar-hide outline-none desk:sticky desk:top-[calc(var(--header-height)+0.5rem)] desk:-m-4 desk:max-h-[calc(100dvh-var(--header-height)-0.5rem)] desk:overflow-y-auto desk:p-4',
          !isOpen && 'max-desk:hidden',
        )}
      >
        {isOpen && (
          <div className="mb-4 flex items-center gap-3 desk:hidden">
            <Button variant="secondary" size="sm" icon={ChevronLeft} onClick={props.onBack}>
              {props.backLabel}
            </Button>
            {props.steps && (
              <>
                <p className="mr-auto text-soft tabular-nums">{props.steps.text}</p>
                <Button
                  variant="secondary"
                  size="icon"
                  onClick={props.steps.onPrevious}
                  disabled={!props.steps.onPrevious}
                  aria-label="Previous"
                >
                  <ChevronLeft aria-hidden />
                </Button>
                <Button
                  variant="secondary"
                  size="icon"
                  onClick={props.steps.onNext}
                  disabled={!props.steps.onNext}
                  aria-label="Next"
                >
                  <ChevronRight aria-hidden />
                </Button>
              </>
            )}
          </div>
        )}
        {props.detail}
      </div>
    </div>
  )
}
