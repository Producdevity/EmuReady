import { ChevronLeft } from 'lucide-react'
import { type ReactNode, useEffect, useRef } from 'react'
import { WIDE_QUERY } from '@/components/catalog/CatalogLayout'
import { Button } from '@/components/ui'
import { cn } from '@/lib/utils'

interface Props {
  list: ReactNode
  /** The open entry, or the first one where both stand side by side. */
  detail: ReactNode
  /** The entry the person opened. On a phone it takes the place of the list. */
  openId: string | null
  onBack: () => void
  backLabel: string
}

export function SplitView(props: Props) {
  const isOpen = props.openId !== null
  const detailRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!props.openId || window.matchMedia(WIDE_QUERY).matches) return
    window.scrollTo({ top: 0 })
    detailRef.current?.focus()
  }, [props.openId])

  return (
    <div className="grid items-start gap-7 desk:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className={cn('min-w-0', isOpen && 'max-desk:hidden')}>{props.list}</div>
      <div
        ref={detailRef}
        tabIndex={-1}
        className={cn(
          'min-w-0 scrollbar-hide outline-none desk:sticky desk:top-[calc(var(--header-height)+0.5rem)] desk:-m-4 desk:max-h-[calc(100dvh-var(--header-height)-0.5rem)] desk:overflow-y-auto desk:p-4',
          !isOpen && 'max-desk:hidden',
        )}
      >
        {isOpen && (
          <Button
            variant="secondary"
            size="sm"
            icon={ChevronLeft}
            onClick={props.onBack}
            className="mb-5 desk:hidden"
          >
            {props.backLabel}
          </Button>
        )}
        {props.detail}
      </div>
    </div>
  )
}
