import { SignInButton, useUser } from '@clerk/nextjs'
import { Check, Download } from 'lucide-react'
import { type useReleaseDownload } from '@/app/downloads/useReleaseDownload'
import { Button, LoadError, LocalizedDate, Skeleton, StableLabel } from '@/components/ui'
import { trackEvent } from '@/lib/analytics'
import { api } from '@/lib/api'
import { env } from '@/lib/env'
import { bytesToHuman } from '@/utils/text'
import { BetaAccess } from './BetaAccess'
import { Checksum } from './Checksum'

const linkClassName = 'text-accent underline-offset-4 hover:underline'

interface Props {
  download: ReturnType<typeof useReleaseDownload>
}

export function BetaCard(props: Props) {
  const { download } = props
  const { isLoaded, isSignedIn = false } = useUser()
  const releaseQuery = api.releases.latest.useQuery({ channel: 'beta' })
  const accessQuery = api.entitlements.getMy.useQuery(undefined, { enabled: isSignedIn })
  const release = releaseQuery.data
  const hasAccess = accessQuery.data?.eligible ?? false
  const isStarted = release !== undefined && release !== null && download.startedId === release.id

  return (
    <section
      aria-labelledby="beta-title"
      className="overflow-hidden rounded-card bg-card-face shadow-raised"
    >
      <div className="p-4 desk:p-6">
        <h2 id="beta-title" className="text-section">
          {release ? `Beta ${release.versionName}` : 'Beta'}
        </h2>
        {releaseQuery.isPending || !isLoaded || (isSignedIn && accessQuery.isPending) ? (
          <Skeleton className="mt-3 h-24" />
        ) : releaseQuery.isError || accessQuery.isError ? (
          <LoadError
            title="The beta version could not be loaded"
            error={releaseQuery.error}
            isRetrying={releaseQuery.isRefetching || accessQuery.isRefetching}
            onRetry={() => {
              void releaseQuery.refetch()
              if (isSignedIn) void accessQuery.refetch()
            }}
          />
        ) : (
          <>
            <p className="mt-1.5 text-soft">
              {release ? (
                <>
                  {bytesToHuman(release.sizeBytes)},{' '}
                  <LocalizedDate date={release.createdAt} format="date" />, version code{' '}
                  {release.versionCode}. New features first, with more errors than the stable
                  version.
                </>
              ) : (
                'No beta is available right now.'
              )}
            </p>
            {!hasAccess ? (
              <p className="mt-3.5">
                You get beta access for life with a{' '}
                <a
                  href={env.EMUREADY_BETA_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={linkClassName}
                  onClick={() =>
                    trackEvent('app_download_click', {
                      platform: 'android',
                      app_name: 'emuready_beta',
                      link_location: 'downloads',
                    })
                  }
                >
                  Google Play purchase
                </a>{' '}
                or one paid month on{' '}
                <a
                  href={env.PATREON_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={linkClassName}
                >
                  Patreon
                </a>
                .
              </p>
            ) : (
              release && (
                <>
                  <Button
                    icon={isStarted ? Check : Download}
                    isLoading={download.pendingId === release.id}
                    onClick={() => void download.start(release, 'emuready_beta')}
                    className="my-4 max-desk:w-full"
                  >
                    <StableLabel
                      label={isStarted ? 'Download started' : 'Download beta'}
                      labels={['Download beta', 'Download started']}
                    />
                  </Button>
                  <Checksum fileName="the beta APK" value={release.sha256} />
                </>
              )
            )}
            {!isSignedIn && (
              <SignInButton mode="modal">
                <Button variant="secondary" className="mt-4">
                  Sign in for beta access
                </Button>
              </SignInButton>
            )}
          </>
        )}
      </div>
      {accessQuery.data && <BetaAccess access={accessQuery.data} />}
    </section>
  )
}
