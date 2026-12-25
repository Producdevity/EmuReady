import { Download, Smartphone } from 'lucide-react'
import { Button, Card, IconTile, Section } from '@/components/ui'
import { EMUREADY_LITE_PLAY_URL } from '@/data/app-links'
import { trackEvent } from '@/lib/analytics'
import { env } from '@/lib/env'

function trackDownload() {
  trackEvent('app_download_click', {
    platform: 'android',
    app_name: 'emuready_lite',
    link_location: 'downloads',
  })
}

export function LiteDownload() {
  return (
    <Section title="EmuReady Lite">
      <Card className="flex flex-wrap items-center gap-x-4 gap-y-4">
        <IconTile icon={Smartphone} />
        <p className="min-w-48 flex-1">
          <span className="block font-semibold">Free</span>
          <span className="block text-sm text-soft">
            Without installing emulators or access to all files.
          </span>
        </p>
        <div className="flex flex-wrap gap-3">
          <Button asChild variant="secondary" icon={Download}>
            <a
              href={env.EMUREADY_LITE_GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={trackDownload}
            >
              GitHub
            </a>
          </Button>
          <Button asChild variant="secondary">
            <a
              href={EMUREADY_LITE_PLAY_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={trackDownload}
            >
              Google Play
            </a>
          </Button>
        </div>
      </Card>
    </Section>
  )
}
