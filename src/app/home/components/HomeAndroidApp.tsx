'use client'

import { Download } from 'lucide-react'
import { Button, Card } from '@/components/ui'
import { EMUREADY_LITE_PLAY_URL } from '@/data/app-links'
import { type AnalyticsEventParams, trackEvent } from '@/lib/analytics'
import { env } from '@/lib/env'

function trackDownload(appName: AnalyticsEventParams<'app_download_click'>['app_name']) {
  trackEvent('app_download_click', {
    platform: 'android',
    app_name: appName,
    link_location: 'home',
  })
}

export function HomeAndroidApp() {
  return (
    <Card className="grid gap-x-10 gap-y-5 desk:grid-cols-[minmax(0,1fr)_auto] desk:items-center">
      <div>
        <h2 className="text-section">EmuReady for Android</h2>
        <p className="mt-2 text-soft">
          Install emulators, manage ROMs and read reports on your device.
        </p>
      </div>
      <div className="flex flex-wrap gap-3 desk:row-span-2">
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
          <a href={EMUREADY_LITE_PLAY_URL} target="_blank" rel="noopener noreferrer">
            Google Play
          </a>
        </Button>
      </div>
      <p className="text-sm text-soft">
        This is EmuReady Lite, the free version.{' '}
        <a
          href={env.EMUREADY_BETA_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackDownload('emuready_beta')}
          className="font-semibold text-accent hover:underline"
        >
          EmuReady
        </a>{' '}
        gets new features first and comes with Patreon support or a purchase on Google Play.
      </p>
    </Card>
  )
}
