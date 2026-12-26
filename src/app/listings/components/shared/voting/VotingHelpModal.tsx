'use client'

import { ThumbsDown, ThumbsUp } from 'lucide-react'
import { Button, Modal } from '@/components/ui'

interface Props {
  isOpen: boolean
  onClose: () => void
}

function VotingHelpModal(props: Props) {
  return (
    <Modal isOpen={props.isOpen} onClose={props.onClose} title="How Votes Work" size="lg">
      <div className="space-y-6">
        <p>
          Votes tell others whether a report is accurate. Vote on whether it matches what you see on
          the same hardware, not on whether you like the game.
        </p>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div>
            <h3 className="mb-2 flex items-center gap-2 font-semibold">
              <ThumbsUp aria-hidden className="size-4.5 text-success" />
              Vote Yes when
            </h3>
            <ul className="list-disc space-y-1 pl-5 text-soft">
              <li>You get similar performance</li>
              <li>The settings match your experience</li>
              <li>The information is accurate and useful</li>
              <li>The author put effort into it</li>
            </ul>
          </div>
          <div>
            <h3 className="mb-2 flex items-center gap-2 font-semibold">
              <ThumbsDown aria-hidden className="size-4.5 text-danger" />
              Vote No when
            </h3>
            <ul className="list-disc space-y-1 pl-5 text-soft">
              <li>The emulator does not exist for this device</li>
              <li>Your results are very different</li>
              <li>The settings look wrong</li>
              <li>The information looks inaccurate</li>
              <li>The report has too little detail</li>
            </ul>
          </div>
        </div>

        <div>
          <h3 className="mb-2 font-semibold">Examples</h3>
          <ul className="space-y-3 text-soft">
            <li>
              Mario Kart on a Galaxy S24, &quot;Runs well, 50-60 FPS&quot;: vote{' '}
              <strong className="font-semibold text-ink">Yes</strong> if your S24 also gets 50-60
              FPS, even if you don&apos;t enjoy the game.
            </li>
            <li>
              The same game, &quot;Crashes on startup&quot;, on a device that you know runs it: vote{' '}
              <strong className="font-semibold text-ink">No</strong>.
            </li>
            <li>
              An older device, &quot;Poor performance, but playable&quot;: vote{' '}
              <strong className="font-semibold text-ink">Yes</strong> if you see the same, even if
              you think the device should run it better.
            </li>
          </ul>
        </div>

        <div className="flex justify-end">
          <Button onClick={props.onClose}>Got it, thanks!</Button>
        </div>
      </div>
    </Modal>
  )
}

export default VotingHelpModal
