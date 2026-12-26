import { Check, Download } from 'lucide-react'
import { Button, Section } from '@/components/ui'
import { EMUREADY_LITE_PLAY_URL } from '@/data/app-links'
import { trackEvent } from '@/lib/analytics'
import { env } from '@/lib/env'

const FEATURES = [
  { name: 'Reports and ratings', inLite: true },
  { name: 'Start games with the settings of a report', inLite: false },
  { name: 'Install and update emulators', inLite: false },
  { name: 'Frame rate overlay in games', inLite: false },
]

function trackDownload() {
  trackEvent('app_download_click', {
    platform: 'android',
    app_name: 'emuready_lite',
    link_location: 'downloads',
  })
}

const included = (
  <>
    <Check aria-hidden className="mx-auto size-5 text-success" />
    <span className="sr-only">Yes</span>
  </>
)

export function LiteSection() {
  return (
    <Section title="EmuReady Lite">
      <div className="rounded-card bg-card-face shadow-raised">
        <table className="w-full large-text:block">
          <caption className="sr-only">EmuReady and EmuReady Lite</caption>
          <thead className="large-text:block">
            <tr className="large-text:grid large-text:grid-cols-2">
              <th scope="col" className="large-text:col-span-2 pl-4 text-left desk:pl-6">
                <span className="sr-only">Feature</span>
              </th>
              <th
                scope="col"
                className="w-24 large-text:w-auto pt-4 pb-2.5 font-semibold desk:w-28"
              >
                EmuReady
              </th>
              <th
                scope="col"
                className="w-16 large-text:w-auto pt-4 pr-4 pb-2.5 font-semibold desk:w-28 desk:pr-6"
              >
                Lite
              </th>
            </tr>
          </thead>
          <tbody className="large-text:block">
            {FEATURES.map((feature) => (
              <tr key={feature.name} className="border-t large-text:grid large-text:grid-cols-2">
                <th
                  scope="row"
                  className="large-text:col-span-2 py-2.5 pl-4 text-left font-normal desk:pl-6"
                >
                  {feature.name}
                </th>
                <td className="py-2.5 text-center">{included}</td>
                <td className="py-2.5 pr-4 text-center text-soft desk:pr-6">
                  {feature.inLite ? included : 'No'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-t px-4 py-4 desk:px-6 desk:pb-5">
          <p className="flex-1 basis-72 text-soft">
            Lite does not ask for permission to install apps or to access all files.
          </p>
          <div className="flex flex-wrap gap-3 max-sm:w-full max-sm:*:flex-1">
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
            <Button asChild variant="secondary" icon={Download}>
              <a
                href={env.EMUREADY_LITE_GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={trackDownload}
              >
                Download Lite
              </a>
            </Button>
          </div>
        </div>
      </div>
    </Section>
  )
}
