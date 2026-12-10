'use client'

import { useCallback, useEffect } from 'react'
import storageKeys from '@/data/storageKeys'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { type AnalyticsEventParams, trackEvent } from '@/lib/analytics'
import { BooleanPreferenceSchema } from '@/schemas/preferences'

type BannerVariant = AnalyticsEventParams<'support_banner_view'>['variant']

export function useCommunitySupportBanner(variant: BannerVariant) {
  const [localDismissed, setLocalDismissed, isHydrated] = useLocalStorage(
    storageKeys.popups.supportBannerDismissed,
    false,
    BooleanPreferenceSchema,
  )

  const isVisible = isHydrated && !localDismissed

  useEffect(() => {
    if (!isVisible) return
    trackEvent('support_banner_view', { variant })
  }, [isVisible, variant])

  const dismiss = useCallback(() => {
    setLocalDismissed(true)
    trackEvent('support_banner_dismiss', { variant })
  }, [setLocalDismissed, variant])

  const handleCTAClick = useCallback(() => {
    trackEvent('support_banner_click', { variant })
  }, [variant])

  return {
    isVisible,
    dismiss,
    handleCTAClick,
  }
}
