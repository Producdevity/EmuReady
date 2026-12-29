import { Check, Download, ExternalLink } from 'lucide-react'
import Image from 'next/image'
import { type AppRelease } from '@/app/downloads/useReleaseDownload'
import { Button, LoadError, LocalizedDate, Skeleton, StableLabel } from '@/components/ui'
import { env } from '@/lib/env'
import { bytesToHuman } from '@/utils/text'

const PICTURES = [
  { theme: 'dark:hidden', src: '/assets/app/app-home-light.webp' },
  { theme: 'hidden dark:block', src: '/assets/app/app-home-dark.webp' },
]

interface Props {
  query: {
    data?: AppRelease | null
    isPending: boolean
    isError: boolean
    error: unknown
    isRefetching: boolean
    refetch: () => void
  }
  isStarting: boolean
  isStarted: boolean
  onDownload: (release: AppRelease) => void
}

export function AppHero(props: Props) {
  const { query } = props
  const release = query.data

  return (
    <div className="grid grid-cols-1 items-center gap-x-12 gap-y-6.5 desk:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
      <div>
        <h1 className="text-hero text-[min(2.125rem,19vw)]/[1.12] desk:text-[2.875rem]/[3.125rem]">
          EmuReady for Android
        </h1>
        <p className="mt-3.5 text-lg">
          Read reports, install emulators and start games with the settings from a report.
        </p>
        <div className="mt-6.5 flex flex-wrap items-center gap-x-5 gap-y-3">
          {query.isPending ? (
            <>
              <Skeleton className="h-13.5 w-54 rounded-[1.25rem] max-desk:w-full" />
              <Skeleton className="my-1 h-10 w-44" />
            </>
          ) : query.isError ? (
            <LoadError
              title="The version could not be loaded"
              error={query.error}
              onRetry={query.refetch}
              isRetrying={query.isRefetching}
            />
          ) : release ? (
            <>
              <Button
                size="lg"
                icon={props.isStarted ? Check : Download}
                isLoading={props.isStarting}
                onClick={() => props.onDownload(release)}
                className="max-desk:w-full"
              >
                <StableLabel
                  label={props.isStarted ? 'Download started' : 'Download APK'}
                  labels={['Download APK', 'Download started']}
                />
              </Button>
              <p className="text-soft">
                <span className="block font-semibold">Version {release.versionName}</span>
                {bytesToHuman(release.sizeBytes)},{' '}
                <LocalizedDate date={release.createdAt} format="date" />
              </p>
            </>
          ) : (
            <Button asChild size="lg" icon={ExternalLink} className="max-desk:w-full">
              <a href={env.EMUREADY_BETA_URL} target="_blank" rel="noopener noreferrer">
                Google Play
              </a>
            </Button>
          )}
        </div>
        {(release || query.isPending) && (
          <p className="mt-4.5 text-[0.9375rem] text-soft">Free, no account needed.</p>
        )}
      </div>
      <div className="rounded-[1.25rem] bg-gray-800 p-1.5 shadow-floating desk:rounded-[1.875rem] desk:p-2.5">
        {PICTURES.map((picture) => (
          <Image
            key={picture.src}
            src={picture.src}
            width={1040}
            height={585}
            unoptimized
            fetchPriority="high"
            alt="Home of the EmuReady app on a handheld with the ratings for its device"
            className={`w-full rounded-lg desk:rounded-[1.25rem] ${picture.theme}`}
          />
        ))}
      </div>
    </div>
  )
}
