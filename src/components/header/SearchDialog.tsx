import { X } from 'lucide-react'
import {
  Dialog,
  DialogClose,
  dialogCloseClassName,
  DialogSurface,
  DialogTitle,
} from '@/components/ui'
import { GameSearchField } from '@/features/games/search/client/GameSearchField'
import { cn } from '@/lib/utils'

interface Props {
  isOpen: boolean
  onClose: () => void
}

export function SearchDialog(props: Props) {
  return (
    <Dialog open={props.isOpen} onOpenChange={(isOpen) => !isOpen && props.onClose()}>
      <DialogSurface
        aria-describedby={undefined}
        areaClassName="items-start"
        className="flex w-full max-w-2xl items-start gap-2"
      >
        <DialogTitle className="sr-only">Search games</DialogTitle>
        <GameSearchField
          location="navbar"
          results="inline"
          onNavigate={props.onClose}
          className="min-w-0 flex-1"
        />
        <DialogClose
          aria-label="Close search"
          className={cn(dialogCloseClassName, 'bg-card-face shadow-raised')}
        >
          <X aria-hidden />
        </DialogClose>
      </DialogSurface>
    </Dialog>
  )
}
