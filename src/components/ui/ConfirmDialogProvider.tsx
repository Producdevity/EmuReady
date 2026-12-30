'use client'

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogAction,
  AlertDialogCancel,
} from '@/components/ui'
import { cn } from '@/lib/utils'

interface ConfirmDialogDetail {
  label: string
  value: string
  tone?: 'default' | 'danger'
}

interface ConfirmDialogOptions {
  title?: string
  description?: string
  details?: ConfirmDialogDetail[]
  confirmText?: string
  cancelText?: string
  confirmVariant?: 'danger'
}

type ConfirmFn = (options: ConfirmDialogOptions) => Promise<boolean>

const ConfirmDialogContext = createContext<ConfirmFn>(() => Promise.resolve(false))

export function ConfirmDialogProvider(props: PropsWithChildren) {
  const [open, setOpen] = useState(false)
  const [options, setOptions] = useState<ConfirmDialogOptions>({})
  const resolveRef = useRef<((result: boolean) => void) | null>(null)

  const resolveDialog = useCallback((result: boolean) => {
    const resolve = resolveRef.current
    resolveRef.current = null
    resolve?.(result)
  }, [])

  const confirm: ConfirmFn = useCallback(
    (opts) => {
      resolveDialog(false)
      setOptions(opts)
      setOpen(true)
      return new Promise((resolve) => {
        resolveRef.current = resolve
      })
    },
    [resolveDialog],
  )

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      setOpen(nextOpen)
      if (!nextOpen) resolveDialog(false)
    },
    [resolveDialog],
  )

  const handleCancel = useCallback(() => {
    setOpen(false)
    resolveDialog(false)
  }, [resolveDialog])

  const handleConfirm = useCallback(() => {
    setOpen(false)
    resolveDialog(true)
  }, [resolveDialog])

  return (
    <ConfirmDialogContext.Provider value={confirm}>
      {props.children}
      <AlertDialog open={open} onOpenChange={handleOpenChange}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{options.title ?? 'Are you sure?'}</AlertDialogTitle>
            {options.description && (
              <AlertDialogDescription>{options.description}</AlertDialogDescription>
            )}
          </AlertDialogHeader>
          {options.details && options.details.length > 0 && (
            <dl className="grid gap-2 rounded-field bg-well p-4 text-sm shadow-sunken">
              {options.details.map((detail, index) => (
                <div
                  key={`${detail.label}-${index}`}
                  className="grid grid-cols-1 gap-1 sm:grid-cols-[max-content_minmax(0,1fr)] sm:gap-4"
                >
                  <dt className="text-soft">{detail.label}</dt>
                  <dd
                    className={cn(
                      'min-w-0 font-semibold break-words sm:text-right',
                      detail.tone === 'danger' && 'text-danger',
                    )}
                  >
                    {detail.value}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel onClick={handleCancel}>
              {options.cancelText ?? 'Cancel'}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirm}
              variant={options.confirmVariant === 'danger' ? 'destructive' : 'primary'}
            >
              {options.confirmText ?? 'Confirm'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ConfirmDialogContext.Provider>
  )
}

export function useConfirmDialog() {
  return useContext(ConfirmDialogContext)
}
