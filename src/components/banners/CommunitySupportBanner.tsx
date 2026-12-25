'use client'

import { AnimatePresence, motion } from 'framer-motion'
import { Heart, X } from 'lucide-react'
import { Button } from '@/components/ui'
import { useCommunitySupportBanner } from '@/hooks/useCommunitySupportBanner'
import { env } from '@/lib/env'
import { cn } from '@/lib/utils'

interface Props {
  variant: Parameters<typeof useCommunitySupportBanner>[0]
}

const BANNER_MARGINS = { home: 'mb-12', list: 'mt-8', detail: '' } satisfies Record<
  Props['variant'],
  string
>

function CommunitySupportBanner(props: Props) {
  const { isVisible, dismiss, handleCTAClick } = useCommunitySupportBanner(props.variant)

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.aside
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          aria-label="Community support"
          className={cn(
            'flex flex-wrap items-center gap-x-4 gap-y-3 rounded-card bg-card-face p-4 shadow-raised sm:flex-nowrap desk:px-6',
            BANNER_MARGINS[props.variant],
          )}
        >
          <p className="basis-full sm:basis-auto sm:flex-1">
            <strong className="font-semibold">EmuReady is open source, free, and ad-free,</strong>{' '}
            but keeping it online isn&apos;t. Patreon supporters help with hosting and bandwidth.
          </p>
          <Button asChild variant="secondary" icon={Heart} className="max-sm:flex-1">
            <a
              href={env.PATREON_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleCTAClick}
            >
              Support Us
            </a>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={dismiss}
            aria-label="Dismiss community support banner"
          >
            <X aria-hidden />
          </Button>
        </motion.aside>
      )}
    </AnimatePresence>
  )
}

export default CommunitySupportBanner
