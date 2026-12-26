'use client'

import { Heart, X } from 'lucide-react'
import { Button } from '@/components/ui'
import { useCommunitySupportBanner } from '@/hooks/useCommunitySupportBanner'
import { env } from '@/lib/env'
import { cn } from '@/lib/utils'
import { DotHeart } from './DotHeart'

interface Props {
  variant: Parameters<typeof useCommunitySupportBanner>[0]
}

const BANNER_MARGINS = { home: '', list: 'mt-8', detail: '' } satisfies Record<
  Props['variant'],
  string
>

function CommunitySupportBanner(props: Props) {
  const { isVisible, dismiss, handleCTAClick } = useCommunitySupportBanner(props.variant)

  if (!isVisible) return null

  return (
    <aside
      aria-label="Community support"
      className={cn(
        'relative grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 rounded-card bg-card-face p-4 pt-4.5 shadow-raised transition-[opacity,translate] duration-220 ease-out starting:translate-y-3 starting:opacity-0 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-5.5 sm:py-4.5 sm:pr-18.5 sm:pl-6 print:hidden',
        BANNER_MARGINS[props.variant],
      )}
    >
      <DotHeart className="w-13 max-sm:mt-1 max-sm:self-start sm:w-15.5" />
      <p className="max-w-180 pr-6.5 text-pretty sm:pr-0 sm:text-balance">
        <strong className="font-semibold">
          EmuReady is open source, free, and <span className="whitespace-nowrap">ad-free,</span>
        </strong>{' '}
        but keeping it online isn&apos;t. Patreon supporters help with hosting and bandwidth.
      </p>
      <Button asChild variant="secondary" icon={Heart} className="max-sm:col-span-2">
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
        className="absolute top-1 right-1 text-soft"
        onClick={dismiss}
        aria-label="Dismiss community support banner"
      >
        <X aria-hidden />
      </Button>
    </aside>
  )
}

export default CommunitySupportBanner
