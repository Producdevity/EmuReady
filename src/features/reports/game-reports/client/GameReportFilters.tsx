'use client'

import { CircleX, SlidersHorizontal } from 'lucide-react'
import { type PropsWithChildren, useState } from 'react'
import { Button, Dialog, FullScreenDialog } from '@/components/ui'
import { WIDE_QUERY } from '@/data/breakpoints'
import { useMediaQuery } from '@/hooks/useMediaQuery'

interface Props extends PropsWithChildren {
  /** Filters that are set inside, for the button that opens them. */
  activeCount: number
  canClear: boolean
  onClear: () => void
}

/** A card beside the reports on wide screens, a screen of its own on narrow ones. */
export function GameReportFilters(props: Props) {
  const [isOpen, setIsOpen] = useState(false)
  const isWide = useMediaQuery(WIDE_QUERY)

  const clearButton = (
    <Button
      variant="ghost"
      size="sm"
      icon={CircleX}
      isFullWidth
      disabled={!props.canClear}
      onClick={props.onClear}
    >
      Clear filters
    </Button>
  )

  if (isWide) {
    return (
      <div className="space-y-4 rounded-card bg-card-face p-4.5 shadow-raised">
        {props.children}
        {clearButton}
      </div>
    )
  }

  return (
    <>
      <Button
        variant="secondary"
        icon={SlidersHorizontal}
        isFullWidth
        onClick={() => setIsOpen(true)}
      >
        {props.activeCount > 0 ? `Filters (${props.activeCount})` : 'Filters'}
      </Button>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <FullScreenDialog title="Filters">
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 py-2">
            {props.children}
            {clearButton}
          </div>
          <div className="shrink-0 p-4">
            <Button isFullWidth onClick={() => setIsOpen(false)}>
              Show reports
            </Button>
          </div>
        </FullScreenDialog>
      </Dialog>
    </>
  )
}
