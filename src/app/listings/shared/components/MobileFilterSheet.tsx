'use client'

import { FunnelIcon } from 'lucide-react'
import { type PropsWithChildren } from 'react'
import { Button, Dialog, FullScreenDialog } from '@/components/ui'
import { useMediaQuery } from '@/hooks/useMediaQuery'

interface Props extends PropsWithChildren {
  title: string
  onClose: () => void
}

export function MobileFilterSheet(props: Props) {
  const hasSidebar = useMediaQuery('(min-width: 1024px)')

  return (
    <Dialog open={!hasSidebar} onOpenChange={(isOpen) => !isOpen && props.onClose()}>
      <FullScreenDialog
        title={props.title}
        icon={
          <FunnelIcon
            className="size-5 shrink-0 text-blue-600 dark:text-blue-400"
            aria-hidden="true"
          />
        }
      >
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-y border-gray-200 p-4 dark:border-gray-700">
          {props.children}
        </div>
        <div className="shrink-0 p-4">
          <Button onClick={props.onClose} className="h-11 w-full">
            Show reports
          </Button>
        </div>
      </FullScreenDialog>
    </Dialog>
  )
}
