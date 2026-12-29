'use client'

import { Toaster as SonnerToaster } from 'sonner'

export function Toaster() {
  return (
    <SonnerToaster
      position="bottom-center"
      closeButton
      className="print:hidden"
      toastOptions={{
        classNames: {
          toast:
            'pointer-events-auto rounded-cover! border-0! bg-toast! text-on-toast! font-sans! text-base! shadow-toast!',
          title: 'font-medium!',
          description: 'text-on-toast/80!',
          actionButton: 'rounded-button-sm! bg-on-toast! text-toast! font-semibold!',
          closeButton: 'border-0! bg-surface! text-ink! shadow-toast!',
        },
      }}
    />
  )
}
