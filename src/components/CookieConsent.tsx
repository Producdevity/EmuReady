'use client'

import { X, Settings, Shield, BarChart3, Target, Check } from 'lucide-react'
import { useEffect, useState } from 'react'
import { entries } from 'remeda'
import { type z } from 'zod'
import { Button, Toggle } from '@/components/ui'
import {
  Dialog,
  DialogClose,
  dialogCloseClassName,
  DialogDescription,
  dialogPanelClassName,
  DialogPresence,
  DialogSurface,
  DialogTitle,
  focusDialog,
} from '@/components/ui/Dialog'
import storageKeys from '@/data/storageKeys'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { cn } from '@/lib/utils'
import {
  SavedCookiePreferencesSchema,
  type CookiePreferencesSchema,
  BooleanPreferenceSchema,
  NullableStringPreferenceSchema,
} from '@/schemas/preferences'
import { useCookieSettings } from './CookieSettingsProvider'

type CookieCategory = 'necessary' | 'analytics' | 'performance'

type CookiePreferences = z.output<typeof CookiePreferencesSchema>

const DEFAULT_PREFERENCES: CookiePreferences = {
  necessary: true,
  analytics: false,
  performance: false,
}

const COOKIE_CATEGORIES = {
  necessary: {
    icon: Shield,
    title: 'Necessary Cookies',
    description: 'Essential for the website to function properly. These cannot be disabled.',
    required: true,
  },
  analytics: {
    icon: BarChart3,
    title: 'Analytics Cookies',
    description: 'Help us understand how you use our site to improve user experience.',
    required: false,
  },
  performance: {
    icon: Target,
    title: 'Performance Cookies',
    description:
      'Measure loading times and record session replays with all text masked (Sentry), so we can find and fix problems.',
    required: false,
  },
} as const

interface Props {
  /** Show the banner on its own until the visitor chooses. Cookie settings always opens it. */
  promptForChoice: boolean
}

function CookieConsent(props: Props) {
  const cookieSettings = useCookieSettings()
  const [isPrompting, setIsPrompting] = useState(false)
  const [showDetails, setShowDetails] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [savedPreferences, setSavedPreferences] = useLocalStorage<CookiePreferences | null>(
    storageKeys.cookies.preferences,
    null,
    SavedCookiePreferencesSchema,
  )
  const [hasConsented, setHasConsented] = useLocalStorage<boolean>(
    storageKeys.cookies.consent,
    false,
    BooleanPreferenceSchema,
  )
  const [, setConsentDate] = useLocalStorage<string | null>(
    storageKeys.cookies.consentDate,
    null,
    NullableStringPreferenceSchema,
  )
  const [draftPreferences, setDraftPreferences] = useState<CookiePreferences | null>(null)
  const preferences = draftPreferences ?? savedPreferences ?? DEFAULT_PREFERENCES

  useEffect(() => {
    if (props.promptForChoice && !hasConsented) {
      const timer = setTimeout(() => setIsPrompting(true), 2000)
      return () => clearTimeout(timer)
    }
  }, [props.promptForChoice, hasConsented])

  const close = () => {
    setIsPrompting(false)
    setShowDetails(false)
    setDraftPreferences(null)
    setSaveError(null)
    cookieSettings.close()
  }

  const savePreferences = (newPreferences: CookiePreferences) => {
    setDraftPreferences(newPreferences)
    setSaveError(null)
    try {
      setSavedPreferences(newPreferences, { notifyOnError: false })
      setConsentDate(new Date().toISOString(), { notifyOnError: false })
      setHasConsented(true, { notifyOnError: false })
      close()
    } catch {
      setSaveError('Your cookie preferences could not be saved. Please try again.')
    }
  }

  const handleAcceptAll = () => {
    const allAccepted: CookiePreferences = {
      necessary: true,
      analytics: true,
      performance: true,
    }
    savePreferences(allAccepted)
  }

  const handleCategoryToggle = (category: CookieCategory) => {
    if (category === 'necessary') return

    setDraftPreferences((previous) => {
      const current = previous ?? preferences
      return { ...current, [category]: !current[category] }
    })
  }

  const isPromptVisible = isPrompting && (!hasConsented || saveError !== null)
  const isVisible = cookieSettings.isOpen || isPromptVisible

  return (
    <DialogPresence>
      {isVisible && (
        <Dialog open onOpenChange={(isOpen) => !isOpen && close()}>
          <DialogSurface
            data-testid="cookie-consent"
            onOpenAutoFocus={focusDialog}
            overlayClassName="z-[70] print:hidden"
            areaClassName="items-end p-4"
            className={cn(
              dialogPanelClassName,
              'max-w-3xl overflow-y-auto overscroll-contain p-5 desk:p-6',
            )}
          >
            <div className="flex items-start gap-3">
              <div className="flex-1">
                <DialogTitle>Cookie Preferences</DialogTitle>
                <DialogDescription>
                  We use cookies to enhance your browsing experience
                </DialogDescription>
              </div>
              <DialogClose aria-label="Close cookie banner" className={dialogCloseClassName}>
                <X aria-hidden />
              </DialogClose>
            </div>

            {saveError && (
              <p role="alert" className="mt-3 text-danger">
                {saveError}
              </p>
            )}

            {showDetails || cookieSettings.isOpen ? (
              <>
                <ul className="mt-4 inset-lines [--line-inset:0rem]">
                  {entries(COOKIE_CATEGORIES).map(([key, category]) => (
                    <li key={key} className="flex items-center gap-4 py-3">
                      <category.icon aria-hidden className="size-5 shrink-0 text-soft" />
                      <div className="min-w-0 flex-1">
                        <h3 className="font-semibold">{category.title}</h3>
                        <p id={`cookie-${key}`} className="text-sm text-soft">
                          {category.description}
                        </p>
                        {category.required && (
                          <p className="mt-1 text-sm font-semibold text-success">Always Active</p>
                        )}
                      </div>
                      <Toggle
                        checked={preferences[key]}
                        onChange={() => handleCategoryToggle(key)}
                        disabled={category.required}
                        aria-label={category.title}
                        aria-describedby={`cookie-${key}`}
                      />
                    </li>
                  ))}
                </ul>
                <div className="mt-5 flex flex-wrap gap-2.5">
                  <Button
                    variant="ghost"
                    onClick={cookieSettings.isOpen ? close : () => setShowDetails(false)}
                    className="mr-auto"
                  >
                    {cookieSettings.isOpen ? 'Cancel' : 'Back'}
                  </Button>
                  <Button variant="secondary" onClick={() => savePreferences(DEFAULT_PREFERENCES)}>
                    Necessary Only
                  </Button>
                  <Button variant="secondary" onClick={handleAcceptAll}>
                    Accept All
                  </Button>
                  <Button icon={Check} onClick={() => savePreferences(preferences)}>
                    Save Preferences
                  </Button>
                </div>
              </>
            ) : (
              <>
                <p className="mt-3">
                  We use cookies to improve your experience and analyze site traffic. Choose which
                  types of cookies you&apos;d like to allow to help us provide you with the best
                  possible experience.
                </p>
                <div className="mt-5 flex flex-wrap justify-end gap-2.5">
                  <Button variant="ghost" icon={Settings} onClick={() => setShowDetails(true)}>
                    Customize
                  </Button>
                  <Button variant="secondary" onClick={() => savePreferences(DEFAULT_PREFERENCES)}>
                    Necessary Only
                  </Button>
                  <Button icon={Check} onClick={handleAcceptAll}>
                    Yeah man, I wanna do it!
                  </Button>
                </div>
              </>
            )}
          </DialogSurface>
        </Dialog>
      )}
    </DialogPresence>
  )
}

export default CookieConsent
