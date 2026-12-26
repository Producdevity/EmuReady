import { useUser } from '@clerk/nextjs'
import { api } from '@/lib/api'
import useMounted from './useMounted'

/**
 * The account of the signed-in user. The server sends pages without one, so there is none while a page
 * starts in the browser either, even when it is already known by then.
 */
export function useViewer() {
  const { isSignedIn } = useUser()
  const canShow = useMounted() && isSignedIn === true
  const { data } = api.users.me.useQuery(undefined, { enabled: canShow })
  return canShow ? data : undefined
}
