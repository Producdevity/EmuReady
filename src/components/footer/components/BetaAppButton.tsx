'use client'

import { ArrowUpRight } from 'lucide-react'
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui'
import { trackEvent } from '@/lib/analytics'
import { env } from '@/lib/env'
import { cn } from '@/lib/utils'
import { type ButtonState } from './footerAppLinks.types'

export function BetaAppButton(props: ButtonState) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <a
          href={env.EMUREADY_BETA_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Open the EmuReady Beta app on Google Play"
          className="group relative inline-flex items-center justify-center gap-2 rounded-lg border border-blue-500/25 bg-gradient-to-br from-blue-500/15 via-indigo-500/10 to-purple-500/15 px-4 py-2 text-left transition-all duration-200 hover:border-blue-500/45 hover:shadow-lg hover:shadow-blue-500/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 dark:border-blue-400/25 dark:from-blue-400/15 dark:via-indigo-400/10 dark:to-purple-400/15 dark:hover:border-blue-400/45 dark:hover:shadow-blue-400/15"
          onClick={() => {
            trackEvent('app_download_click', {
              platform: 'android',
              app_name: 'emuready_beta',
              link_location: 'footer',
            })
          }}
        >
          <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-blue-400/20 via-indigo-500/15 to-purple-500/20 opacity-0 transition-opacity duration-300 blur-lg group-hover:opacity-100" />
          <div
            className={cn(
              'relative flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-white transition-transform duration-300',
              props.isHovered
                ? 'scale-110 shadow-lg shadow-blue-600/35 dark:shadow-blue-400/30'
                : 'shadow-md shadow-blue-600/20 dark:shadow-blue-400/20',
            )}
          >
            <ArrowUpRight className="h-4 w-4" />
          </div>
          <div className="relative text-left">
            <p className="text-sm font-semibold text-gray-900 dark:text-white">EmuReady Beta App</p>
            <p className="text-xs text-gray-600 dark:text-gray-300">Google Play</p>
          </div>
        </a>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-xs">
        <div className="text-center">
          <p className="font-medium mb-1">EmuReady Beta</p>
          <p className="text-xs text-gray-600 dark:text-gray-400">
            Head to the Google Play Store to get the EmuReady Beta app with all the features
          </p>
        </div>
      </TooltipContent>
    </Tooltip>
  )
}
