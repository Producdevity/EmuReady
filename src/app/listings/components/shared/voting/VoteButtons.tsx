'use client'

import { useUser, SignInButton } from '@clerk/nextjs'
import { motion } from 'framer-motion'
import { CheckCircle, XCircle, HelpCircle } from 'lucide-react'
import { startTransition, useOptimistic, useState } from 'react'
import { type ReportType, trackEvent } from '@/lib/analytics'
import { getSuccessRateBarColor } from '@/utils/badge-colors'
import { getBarWidth, toggleVote, type VoteState } from '@/utils/vote'
import { wilsonPercent } from '@/utils/wilson-score'
import VotingHelpModal from './VotingHelpModal'

interface Props {
  currentVote: boolean | null
  upVoteCount: number
  totalVotes: number
  /** Resolves when the report shows the saved vote. The page reports failures. */
  onVote: (value: boolean) => Promise<unknown>
  isLoading: boolean
  reportType: ReportType
}

export function VoteButtons(props: Props) {
  const isAuthenticated = !!useUser().user
  const [showHelpModal, setShowHelpModal] = useState(false)
  const [votes, showVotes] = useOptimistic<VoteState>({
    vote: props.currentVote,
    upVotes: props.upVoteCount,
    totalVotes: props.totalVotes,
  })

  const handleVote = (value: boolean) => {
    const voteDirection = votes.vote === value ? 'remove' : value ? 'up' : 'down'

    startTransition(async () => {
      showVotes(toggleVote(votes, value))
      try {
        await props.onVote(value)
      } catch {
        return
      }
      trackEvent('report_vote', { report_type: props.reportType, vote_direction: voteDirection })
    })
  }

  const successRate = wilsonPercent(votes.upVotes, Math.max(0, votes.totalVotes - votes.upVotes))

  const barColor = getSuccessRateBarColor(successRate)
  const barWidth = getBarWidth(successRate, votes.totalVotes)

  return (
    <>
      <div className="flex flex-col items-center gap-2">
        {/* Header with title and help */}
        <div className="flex items-center gap-2 mb-1">
          <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Community Verification
          </h3>
          <button
            type="button"
            onClick={() => setShowHelpModal(true)}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
            title="How does verification work?"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-4 mt-2">
          <button
            type="button"
            onClick={() => handleVote(true)}
            disabled={!isAuthenticated || props.isLoading}
            aria-pressed={votes.vote === true}
            className={`flex flex-col items-center p-3 rounded-lg transition-colors border-2 ${
              votes.vote === true
                ? 'bg-green-50 border-green-200 text-green-700 dark:bg-green-900/20 dark:border-green-700 dark:text-green-400'
                : 'border-gray-200 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800 text-gray-500 dark:text-gray-400 hover:border-green-300 dark:hover:border-green-600'
            }`}
            title={isAuthenticated ? 'Confirm - This matches my experience' : 'Login to verify'}
          >
            <CheckCircle className="w-6 h-6 mb-1" />
            <span className="text-xs font-medium">Confirm</span>
          </button>

          <div className="text-center px-4">
            <div className="text-3xl font-bold text-gray-700 dark:text-gray-200">
              {successRate}%
            </div>
            <div className="text-xs text-gray-500 dark:text-gray-400">
              verified by {votes.totalVotes} users
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleVote(false)}
            disabled={!isAuthenticated || props.isLoading}
            aria-pressed={votes.vote === false}
            className={`flex flex-col items-center p-3 rounded-lg transition-colors border-2 ${
              votes.vote === false
                ? 'bg-red-50 border-red-200 text-red-700 dark:bg-red-900/20 dark:border-red-700 dark:text-red-400'
                : 'border-gray-200 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800 text-gray-500 dark:text-gray-400 hover:border-red-300 dark:hover:border-red-600'
            }`}
            title={
              isAuthenticated ? "Inaccurate - This doesn't match my experience" : 'Login to verify'
            }
          >
            <XCircle className="w-6 h-6 mb-1" />
            <span className="text-xs font-medium">Inaccurate</span>
          </button>
        </div>

        <div
          role="progressbar"
          aria-label={`$Community Verification success rate`}
          aria-valuenow={successRate}
          aria-valuemin={0}
          aria-valuemax={100}
          className="w-full mt-4 h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden"
        >
          <motion.div
            className={`h-full ${barColor}`}
            initial={{ width: 0 }}
            animate={{ width: `${barWidth}%` }}
            transition={{ duration: 0.5 }}
          />
        </div>

        {!isAuthenticated && (
          <div className="text-xs text-center text-gray-500 dark:text-gray-400 mt-2">
            <SignInButton mode="modal">
              <button className="text-blue-500 hover:underline" data-clerk-sign-in-trigger>
                Sign in
              </button>
            </SignInButton>{' '}
            to verify
          </div>
        )}
      </div>

      <VotingHelpModal isOpen={showHelpModal} onClose={() => setShowHelpModal(false)} />
    </>
  )
}
