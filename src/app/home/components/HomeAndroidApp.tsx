'use client'

import { Download } from 'lucide-react'
import { Button, Card } from '@/components/ui'
import { type AnalyticsEventParams, trackEvent } from '@/lib/analytics'
import { env } from '@/lib/env'

const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.producdevity.emureadylite'

function trackDownload(appName: AnalyticsEventParams<'app_download_click'>['app_name']) {
  trackEvent('app_download_click', {
    platform: 'android',
    app_name: appName,
    link_location: 'home',
  })
}

export function HomeAndroidApp() {
  return (
    <Card>
      <h2 className="text-section">EmuReady for Android</h2>
      <p className="mt-2 text-soft">
        Check reports on the device you play on, install emulators and manage ROMs.
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Button asChild icon={Download}>
          <a
            href={env.EMUREADY_LITE_GITHUB_URL}
            onClick={() => trackDownload('emuready_lite')}
            title="EmuReady releases on GitHub"
          >
            Download
          </a>
        </Button>
        <Button asChild variant="secondary">
          <a href={PLAY_STORE_URL} target="_blank" rel="noopener noreferrer">
            Google Play
          </a>
        </Button>
      </div>
      <p className="mt-5 text-sm text-soft">
        <a
          href={env.EMUREADY_BETA_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackDownload('emuready_beta')}
          className="font-semibold text-accent hover:underline"
        >
          EmuReady Beta
        </a>{' '}
        gets new features first. It comes with Patreon support or a purchase on Google Play.
      </p>
    </Card>
  )
}
