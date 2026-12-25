import { useUser } from '@clerk/nextjs'
import { useEffect, useState } from 'react'
import { type AnalyticsEventParams, trackEvent } from '@/lib/analytics'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { type RouterOutput } from '@/types/trpc'
import getErrorMessage from '@/utils/getErrorMessage'

export type AppRelease = NonNullable<RouterOutput['releases']['latest']>

const STARTED_MS = 6000

/** Starts the download of an APK and tells which one was started a moment ago. */
export function useReleaseDownload() {
  const { isSignedIn = false } = useUser()
  const accessQuery = api.entitlements.getMy.useQuery(undefined, { enabled: isSignedIn })
  const signDownload = api.releases.signDownload.useMutation()
  const [startedId, setStartedId] = useState<string | null>(null)

  useEffect(() => {
    if (!startedId) return
    const timer = setTimeout(() => setStartedId(null), STARTED_MS)
    return () => clearTimeout(timer)
  }, [startedId])

  async function start(
    release: AppRelease,
    appName: AnalyticsEventParams<'app_download_click'>['app_name'],
  ) {
    try {
      // A signed download is recorded. Without access the server signs nothing.
      const { url } = accessQuery.data?.eligible
        ? await signDownload.mutateAsync({ releaseId: release.id })
        : { url: release.apkUrl }
      trackEvent('app_download_click', {
        platform: 'android',
        app_name: appName,
        link_location: 'downloads',
      })
      window.location.assign(url)
      setStartedId(release.id)
    } catch (error) {
      toast.error(getErrorMessage(error, 'The download could not be started'))
    }
  }

  return {
    start,
    startedId,
    pendingId: signDownload.isPending ? signDownload.variables.releaseId : null,
  }
}
