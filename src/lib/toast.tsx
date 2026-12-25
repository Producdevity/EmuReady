import { CheckCircle, XCircle, AlertTriangle, Info } from 'lucide-react'
import { type ReactNode } from 'react'
import { type ExternalToast, toast as sonnerToast } from 'sonner'

const DURATION_MS = 2600
/** Leaves time to press Undo. */
const DURATION_WITH_ACTION_MS = 6000

interface ToastOptions {
  /** A toast with the same ID takes its place, and `dismiss` closes it. */
  id?: string
  onAutoClose?: () => void
  onDismiss?: () => void
  /** At the bottom by default. */
  position?: ExternalToast['position']
  duration?: number
  action?: { label: string; onClick: () => void }
  description?: ReactNode
}

type ToastType = 'success' | 'error' | 'warning' | 'info' | 'message'

const iconMap: Record<ToastType, ReactNode> = {
  success: <CheckCircle className="h-5 w-5" />,
  error: <XCircle className="h-5 w-5" />,
  warning: <AlertTriangle className="h-5 w-5" />,
  info: <Info className="h-5 w-5" />,
  message: null,
}

type ToastTitle = (() => ReactNode) | ReactNode

const toastMap: Record<ToastType, (message: ToastTitle, options?: ExternalToast) => void> = {
  success: sonnerToast.success,
  error: sonnerToast.error,
  warning: sonnerToast.warning,
  info: sonnerToast.info,
  message: sonnerToast,
}

function show(type: ToastType, message: ReactNode, options?: ToastOptions) {
  const finalOptions: ExternalToast = {
    duration: options?.action ? DURATION_WITH_ACTION_MS : DURATION_MS,
    ...options,
    icon: iconMap[type],
  }

  const toastFunction = toastMap[type] || sonnerToast

  return toastFunction(message, finalOptions)
}

const toast = {
  success: (message: ReactNode, options?: ToastOptions) => {
    show('success', message, options)
  },
  error: (message: ReactNode, options?: ToastOptions) => {
    show('error', message, options)
  },
  warning: (message: ReactNode, options?: ToastOptions) => {
    show('warning', message, options)
  },
  info: (message: ReactNode, options?: ToastOptions) => {
    show('info', message, options)
  },
  message: (message: ReactNode, options?: ToastOptions) => {
    show('message', message, options)
  },
  dismiss: (id: string) => {
    sonnerToast.dismiss(id)
  },
}

export default toast
