import { X } from 'lucide-react'
import { type ComponentProps } from 'react'
import {
  Dialog,
  DialogClose,
  dialogCloseClassName,
  DialogSurface,
  DialogTitle,
} from '@/components/ui'
import { SiteSearchField } from '@/features/games/search/client/SiteSearchField'
import { cn } from '@/lib/utils'

interface Props {
  location: ComponentProps<typeof SiteSearchField>['location']
  isOpen: boolean
  onClose: () => void
}

export function SearchDialog(props: Props) {
  return (
    <Dialog open={props.isOpen} onOpenChange={(isOpen) => !isOpen && props.onClose()}>
      <DialogSurface
        aria-describedby={undefined}
        areaClassName="items-start"
        className="flex max-h-full w-full max-w-2xl gap-2"
      >
        <DialogTitle className="sr-only">Search</DialogTitle>
        <SiteSearchField
          location={props.location}
          results="inline"
          onNavigate={props.onClose}
          inputClassName="pr-2"
          className="flex min-w-0 flex-1 flex-col"
        />
        <DialogClose
          aria-label="Close search"
          className={cn(dialogCloseClassName, 'self-start bg-card-face shadow-modal')}
        >
          <X aria-hidden />
        </DialogClose>
      </DialogSurface>
    </Dialog>
  )
}
