'use client'

import { useClerk, useUser } from '@clerk/nextjs'
import dynamic from 'next/dynamic'
import { useState, useEffect } from 'react'
import storageKeys from '@/data/storageKeys'
import { useLocalStorage } from '@/hooks'
import { trackEvent } from '@/lib/analytics'
import { BooleanPreferenceSchema } from '@/schemas/preferences'
import { ms } from '@/utils/time'

const VoteReminder = dynamic(() => import('./VoteReminder').then((mod) => mod.VoteReminder))

interface Props {
  reportId: string
  currentVote: boolean | null
  onVote: (value: boolean) => void
  isLoading: boolean
}

export function VoteReminderBanner(props: Props) {
  const clerk = useClerk()
  const isAuthenticated = !!useUser().user
  const [isVisible, setIsVisible] = useState(false)
  const [hasBeenDismissed, setHasBeenDismissed] = useLocalStorage(
    storageKeys.popups.voteReminderDismissed,
    false,
    BooleanPreferenceSchema,
  )
  const [previousVote, setPreviousVote] = useState(props.currentVote)

  if (previousVote !== props.currentVote) {
    setPreviousVote(props.currentVote)
    setIsVisible(false)
  }

  useEffect(() => {
    if (hasBeenDismissed || props.currentVote !== null) return

    const timer = setTimeout(() => {
      setIsVisible(true)
      trackEvent('vote_reminder_view', {})
    }, ms.seconds(60))

    return () => clearTimeout(timer)
  }, [hasBeenDismissed, props.reportId, props.currentVote])

  const handleDismiss = () => {
    trackEvent('vote_reminder_dismiss', {})

    setIsVisible(false)
    setHasBeenDismissed(true)
  }

  const handleVote = (value: boolean) => {
    trackEvent('vote_reminder_click', {})

    if (!isAuthenticated) {
      clerk.openSignIn()
      return
    }

    props.onVote(value)
    setIsVisible(false)
  }

  if (!isVisible || hasBeenDismissed || props.currentVote !== null) return null

  return <VoteReminder isVoting={props.isLoading} onVote={handleVote} onDismiss={handleDismiss} />
}
