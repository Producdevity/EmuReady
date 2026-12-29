'use client'

import { X, CircleHelp } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui'
import voteReminderMessages from './voteReminderMessages'
import VotingHelpModal from './VotingHelpModal'

interface Props {
  isVoting: boolean
  onVote: (value: boolean) => void
  onDismiss: () => void
}

function pickMessage() {
  return voteReminderMessages[Math.floor(Math.random() * voteReminderMessages.length)]
}

export function VoteReminder(props: Props) {
  const [message] = useState(pickMessage)
  const [isHelpOpen, setIsHelpOpen] = useState(false)

  if (!message) return null
  const { upVote, downVote, dismiss } = message

  return (
    <>
      <div
        data-vote-reminder
        className="fixed right-4 bottom-4 z-40 w-80 max-w-[calc(100vw-2rem)] rounded-card bg-card-face p-5 shadow-modal transition-[opacity,translate] duration-220 ease-out starting:translate-x-full starting:opacity-0 desk:right-6 desk:bottom-6 print:hidden"
      >
        <div className="flex items-start gap-1">
          <p className="mr-auto pt-1.5 font-semibold">{message.label}</p>
          <Button
            variant="ghost"
            size="icon"
            aria-label="How votes work"
            title="How votes work"
            onClick={() => setIsHelpOpen(true)}
            className="-mt-1.5 text-soft"
          >
            <CircleHelp aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Close"
            title="Close"
            onClick={props.onDismiss}
            className="-mt-1.5 -mr-1.5 text-soft"
          >
            <X aria-hidden />
          </Button>
        </div>

        <p className="mb-4 text-soft">{message.text}</p>

        <div className="flex flex-col gap-3">
          <Button
            variant="secondary"
            icon={upVote.Icon}
            onClick={() => props.onVote(true)}
            isBusy={props.isVoting}
            className="h-auto min-h-11.5 py-2 whitespace-normal"
          >
            {upVote.label}
          </Button>
          <Button
            variant="secondary"
            icon={downVote.Icon}
            onClick={() => props.onVote(false)}
            isBusy={props.isVoting}
            className="h-auto min-h-11.5 py-2 whitespace-normal"
          >
            {downVote.label}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={props.onDismiss}
            className="h-auto min-h-10 py-1.5 text-soft whitespace-normal"
          >
            {dismiss.label}
          </Button>
        </div>
      </div>
      <VotingHelpModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />
    </>
  )
}
