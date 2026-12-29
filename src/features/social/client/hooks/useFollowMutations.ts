import { api } from '@/lib/api'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'

export function useFollowMutations() {
  const utils = api.useUtils()
  const options = {
    onSuccess: () => Promise.all([utils.social.invalidate(), utils.users.getUserById.invalidate()]),
    onError: (error: unknown) => toast.error(getErrorMessage(error)),
  }

  return {
    follow: api.social.follow.useMutation(options),
    unfollow: api.social.unfollow.useMutation(options),
    removeFollower: api.social.removeFollower.useMutation(options),
  }
}
