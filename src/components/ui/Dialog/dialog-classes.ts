import { buttonVariants } from '@/components/ui/Button'

export const dialogOverlayClassName =
  'fixed inset-0 z-50 bg-overlay duration-140 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0'

export const dialogPanelClassName =
  'max-h-full w-full rounded-card bg-card-face text-ink shadow-modal data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-bottom-1.5 data-[state=closed]:duration-140 data-[state=open]:animate-in data-[state=open]:duration-220 data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-10'

/** Keeps the buttons of a long form in view at the bottom of a modal. */
export const dialogActionsClassName =
  'sticky -bottom-4 -mx-4 -mb-4 flex justify-end gap-3 border-t bg-card-face px-4 py-3 sm:-bottom-6 sm:-mx-6 sm:-mb-6 sm:px-6'

export const dialogCloseClassName = buttonVariants({
  variant: 'ghost',
  size: 'icon',
  className: 'text-soft hover:text-ink',
})
