'use client'

import { X } from 'lucide-react'
import { Dialog, DialogClose, DialogSurface, DialogTitle } from '@/components/ui'
import { GameSearchField } from '@/features/games/search/client/GameSearchField'

interface Props {
  isOpen: boolean
  onClose: () => void
}

function MobileSearchOverlay(props: Props) {
  return (
    <Dialog open={props.isOpen} onOpenChange={(isOpen) => !isOpen && props.onClose()}>
      <DialogSurface
        aria-describedby={undefined}
        overlayClassName="backdrop-blur-xl"
        areaClassName="items-start"
        className="w-full max-w-2xl"
      >
        <DialogTitle className="sr-only">Search games</DialogTitle>
        <div className="flex items-start gap-2">
          <GameSearchField
            location="navbar"
            results="inline"
            onNavigate={props.onClose}
            className="min-w-0 flex-1"
            inputClassName="min-h-13 sm:text-lg"
          />
          <DialogClose
            aria-label="Close search"
            className="flex size-13 shrink-0 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
          >
            <X className="size-5" />
          </DialogClose>
        </div>
      </DialogSurface>
    </Dialog>
  )
}

export default MobileSearchOverlay
