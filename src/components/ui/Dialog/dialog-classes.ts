import { buttonVariants } from '@/components/ui/Button'

export const dialogOverlayClassName =
  'fixed inset-0 z-50 bg-overlay data-[state=open]:animate-in data-[state=open]:fade-in-0'

export const dialogPanelClassName =
  'max-h-full w-full rounded-card bg-card-face text-ink shadow-modal duration-200 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-10'

export const dialogCloseClassName = buttonVariants({
  variant: 'ghost',
  size: 'icon',
  className: 'text-soft hover:text-ink',
})
