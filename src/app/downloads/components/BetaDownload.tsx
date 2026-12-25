'use client'

import { Copy, Download, ExternalLink, Smartphone } from 'lucide-react'
import {
  Button,
  Card,
  EmptyState,
  IconTile,
  ListSkeleton,
  LoadError,
  LocalizedDate,
  Section,
} from '@/components/ui'
import { trackEvent } from '@/lib/analytics'
import { api } from '@/lib/api'
import { env } from '@/lib/env'
import toast from '@/lib/toast'
import { copyToClipboard } from '@/utils/copyToClipboard'
import getErrorMessage from '@/utils/getErrorMessage'
import { bytesToHuman } from '@/utils/text'

function trackDownload() {
  trackEvent('app_download_click', {
    platform: 'android',
    app_name: 'emuready_beta',
    link_location: 'downloads',
  })
}

export function BetaDownload() {
  const releaseQuery = api.releases.latest.useQuery({})
  const accessQuery = api.entitlements.getMy.useQuery()
  const signDownload = api.releases.signDownload.useMutation()
  const release = releaseQuery.data
  const hasAccess = accessQuery.data?.eligible ?? false

  async function download(releaseId: string) {
    try {
      const { url } = await signDownload.mutateAsync({ releaseId })
      trackDownload()
      window.location.href = url
    } catch (error) {
      toast.error(getErrorMessage(error, 'The download could not be started'))
    }
  }

  if (releaseQuery.isPending || accessQuery.isPending) return <ListSkeleton rows={2} />

  return (
    <Section title="EmuReady Beta">
      {releaseQuery.isError || accessQuery.isError ? (
        <LoadError
          title="The beta version could not be loaded"
          isRetrying={releaseQuery.isFetching || accessQuery.isFetching}
          onRetry={() => {
            void releaseQuery.refetch()
            void accessQuery.refetch()
          }}
        />
      ) : hasAccess && !release ? (
        <EmptyState title="No beta version to download" />
      ) : (
        <Card>
          <div className="flex flex-wrap items-center gap-4">
            <IconTile icon={Smartphone} />
            <p className="min-w-48 flex-1">
              <span className="block font-semibold">
                {release ? `Version ${release.versionName}` : 'All features'}
              </span>
              {release && (
                <span className="block text-sm text-soft">
                  {[`Build ${release.versionCode}`, bytesToHuman(release.sizeBytes)]
                    .filter(Boolean)
                    .join(', ')}
                  , <LocalizedDate date={release.createdAt} format="date" />
                </span>
              )}
              <span className="block text-sm text-soft">Can install emulators.</span>
            </p>
            {hasAccess && release ? (
              <Button
                icon={Download}
                isLoading={signDownload.isPending}
                onClick={() => void download(release.id)}
                className="max-sm:w-full"
              >
                Download
              </Button>
            ) : (
              <Button asChild variant="secondary" icon={ExternalLink}>
                <a
                  href={env.EMUREADY_BETA_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={trackDownload}
                >
                  Google Play
                </a>
              </Button>
            )}
          </div>
          {hasAccess && release ? (
            <div className="mt-4 flex items-center gap-3 rounded-lg bg-well py-2.5 pr-2.5 pl-4 shadow-sunken">
              <p className="min-w-0 flex-1 text-sm">
                <span className="block text-soft">SHA-256</span>
                <span className="block font-mono wrap-anywhere">{release.sha256}</span>
              </p>
              <Button
                variant="secondary"
                size="sm"
                icon={Copy}
                onClick={() => copyToClipboard(release.sha256, 'checksum')}
              >
                Copy
              </Button>
            </div>
          ) : (
            <p className="mt-4 text-sm">
              The download needs a purchase on Google Play or one paid month on Patreon. Access has
              no end date.
            </p>
          )}
        </Card>
      )}
    </Section>
  )
}
