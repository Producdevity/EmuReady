'use client'

import { useClerk, useUser } from '@clerk/nextjs'
import { motion, AnimatePresence } from 'framer-motion'
import { X, CircleHelp } from 'lucide-react'
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui'
import storageKeys from '@/data/storageKeys'
import { useLocalStorage } from '@/hooks'
import { trackEvent } from '@/lib/analytics'
import { BooleanPreferenceSchema } from '@/schemas/preferences'
import { ms } from '@/utils/time'
import voteReminderMessages from './voteReminderMessages'
import VotingHelpModal from './VotingHelpModal'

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
  const [showHelpModal, setShowHelpModal] = useState(false)

  const [previousVote, setPreviousVote] = useState(props.currentVote)

  if (previousVote !== props.currentVote) {
    setPreviousVote(props.currentVote)
    setIsVisible(false)
  }

  const [selectedMessage] = useState(() => {
    const randomIndex = Math.floor(Math.random() * voteReminderMessages.length)
    return voteReminderMessages[randomIndex]
  })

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

  if (hasBeenDismissed || !selectedMessage || props.currentVote !== null) {
    return null
  }

  const { upVote, downVote, dismiss } = selectedMessage

  return (
    <>
      <AnimatePresence>
        {isVisible && (
          <motion.div
            initial={{ x: 400, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 400, opacity: 0 }}
            transition={{
              type: 'spring',
              stiffness: 300,
              damping: 30,
            }}
            className="fixed right-4 bottom-4 z-40 w-80 max-w-[calc(100vw-2rem)] rounded-card bg-card-face p-5 shadow-modal desk:right-6 desk:bottom-6"
          >
            <div className="flex items-start gap-1">
              <p className="mr-auto pt-1.5 font-semibold">{selectedMessage.label}</p>
              <Button
                variant="ghost"
                size="icon"
                aria-label="How votes work"
                title="How votes work"
                onClick={() => setShowHelpModal(true)}
                className="-mt-1.5 text-soft"
              >
                <CircleHelp aria-hidden />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Close"
                title="Close"
                onClick={handleDismiss}
                className="-mt-1.5 -mr-1.5 text-soft"
              >
                <X aria-hidden />
              </Button>
            </div>

            <p className="mb-4 text-soft">{selectedMessage.text}</p>

            <div className="flex flex-col gap-3">
              <Button
                variant="secondary"
                icon={upVote.Icon}
                onClick={() => handleVote(true)}
                disabled={props.isLoading}
                className="h-auto min-h-11.5 py-2 whitespace-normal"
              >
                {upVote.label}
              </Button>
              <Button
                variant="secondary"
                icon={downVote.Icon}
                onClick={() => handleVote(false)}
                disabled={props.isLoading}
                className="h-auto min-h-11.5 py-2 whitespace-normal"
              >
                {downVote.label}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleDismiss}
                className="h-auto min-h-10 py-1.5 text-soft whitespace-normal"
              >
                {dismiss.label}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <VotingHelpModal isOpen={showHelpModal} onClose={() => setShowHelpModal(false)} />
    </>
  )
}
