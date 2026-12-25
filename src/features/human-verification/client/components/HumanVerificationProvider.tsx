'use client'

import Script from 'next/script'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui'
import { type HUMAN_VERIFICATION_ACTION } from '@/features/human-verification/shared/constants'
import { env } from '@/lib/env'

type TurnstileWidgetId = string

interface TurnstileApi {
  render: (
    container: HTMLElement,
    options: Record<string, unknown>,
  ) => TurnstileWidgetId | undefined
  remove: (widgetId: TurnstileWidgetId) => void
  reset: (widgetId: TurnstileWidgetId) => void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

interface VerificationRequest {
  action: typeof HUMAN_VERIFICATION_ACTION
}

type RequestVerification = (request: VerificationRequest) => Promise<string>
type ScriptStatus = 'idle' | 'ready' | 'failed'

const VERIFICATION_SCRIPT_LOAD_TIMEOUT_MS = 20_000

const HumanVerificationContext = createContext<RequestVerification | null>(null)

interface PendingRequest {
  action: typeof HUMAN_VERIFICATION_ACTION
  resolve: (token: string) => void
  reject: (error: Error) => void
}

export function HumanVerificationProvider(props: PropsWithChildren) {
  const [pendingRequest, setPendingRequest] = useState<PendingRequest | null>(null)
  const [scriptStatus, setScriptStatus] = useState<ScriptStatus>(() =>
    typeof window !== 'undefined' && window.turnstile ? 'ready' : 'idle',
  )
  const [widgetContainer, setWidgetContainer] = useState<HTMLDivElement | null>(null)
  const widgetIdRef = useRef<TurnstileWidgetId | null>(null)
  const pendingRequestRef = useRef<PendingRequest | null>(null)
  const turnstileSiteKey = env.TURNSTILE_SITE_KEY

  const requestVerification = useCallback<RequestVerification>(
    (request) => {
      if (!turnstileSiteKey) {
        return Promise.reject(new Error('Human verification is not configured.'))
      }

      if (scriptStatus === 'failed') {
        return Promise.reject(new Error('Human verification failed to load.'))
      }

      if (pendingRequestRef.current) {
        return Promise.reject(new Error('Human verification is already in progress.'))
      }

      return new Promise((resolve, reject) => {
        const nextRequest = { action: request.action, resolve, reject }
        pendingRequestRef.current = nextRequest
        setPendingRequest(nextRequest)
      })
    },
    [scriptStatus, turnstileSiteKey],
  )

  const closeDialog = useCallback(() => {
    pendingRequestRef.current = null
    setPendingRequest(null)
  }, [])

  useEffect(() => {
    if (!pendingRequest || scriptStatus !== 'idle') return

    const timeoutId = window.setTimeout(() => {
      setScriptStatus('failed')
      pendingRequest.reject(new Error('Human verification failed to load. Please try again.'))
      closeDialog()
    }, VERIFICATION_SCRIPT_LOAD_TIMEOUT_MS)

    return () => window.clearTimeout(timeoutId)
  }, [closeDialog, pendingRequest, scriptStatus])

  useEffect(() => {
    const turnstile = window.turnstile
    if (!pendingRequest || scriptStatus !== 'ready' || !widgetContainer || !turnstile) return

    let widgetId: TurnstileWidgetId | undefined
    try {
      widgetId = turnstile.render(widgetContainer, {
        sitekey: turnstileSiteKey,
        action: pendingRequest.action,
        theme: 'auto',
        size: 'flexible',
        appearance: 'always',
        callback: (token: string) => {
          pendingRequest.resolve(token)
          closeDialog()
        },
        'error-callback': () => {
          pendingRequest.reject(new Error('Human verification failed. Please try again.'))
          closeDialog()
        },
        'expired-callback': () => {
          if (widgetIdRef.current && window.turnstile) {
            window.turnstile.reset(widgetIdRef.current)
          }
        },
        'timeout-callback': () => {
          pendingRequest.reject(new Error('Human verification timed out. Please try again.'))
          closeDialog()
        },
        'unsupported-callback': () => {
          pendingRequest.reject(new Error('Human verification is not supported in this browser.'))
          closeDialog()
        },
      })
    } catch {
      pendingRequest.reject(new Error('Human verification failed to render. Please try again.'))
      queueMicrotask(closeDialog)
      return
    }

    if (!widgetId) {
      pendingRequest.reject(new Error('Human verification failed to render. Please try again.'))
      queueMicrotask(closeDialog)
      return
    }

    widgetIdRef.current = widgetId

    return () => {
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current)
        widgetIdRef.current = null
      }
    }
  }, [closeDialog, pendingRequest, scriptStatus, turnstileSiteKey, widgetContainer])

  const handleOpenChange = (open: boolean) => {
    if (open || !pendingRequest) return
    pendingRequest.reject(new Error('Human verification was cancelled.'))
    closeDialog()
  }

  return (
    <HumanVerificationContext.Provider value={requestVerification}>
      {turnstileSiteKey && (
        <Script
          src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
          strategy="afterInteractive"
          onReady={() => setScriptStatus('ready')}
          onError={() => {
            setScriptStatus('failed')
            pendingRequestRef.current?.reject(new Error('Human verification failed to load.'))
            closeDialog()
          }}
        />
      )}
      {props.children}
      <Dialog open={!!pendingRequest} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Human verification</DialogTitle>
            <DialogDescription>
              This check keeps automated posts out. What you filled in stays here.
            </DialogDescription>
          </DialogHeader>
          <div className="flex min-h-20 items-center justify-center">
            {scriptStatus !== 'ready' && <p className="text-soft">Loading the check...</p>}
            <div ref={setWidgetContainer} className="min-h-16 w-full" />
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => handleOpenChange(false)}>
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </HumanVerificationContext.Provider>
  )
}

export function useHumanVerification() {
  const requestVerification = useContext(HumanVerificationContext)
  if (!requestVerification) {
    throw new Error('useHumanVerification must be used inside HumanVerificationProvider')
  }

  return requestVerification
}
