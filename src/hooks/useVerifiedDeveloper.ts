import { api } from '@/lib/api'

function useVerifiedDeveloper(userId: string, emulatorId: string) {
  const query = api.verifiedDevelopers.isVerifiedDeveloper.useQuery(
    { userId, emulatorId },
    { enabled: !!userId && !!emulatorId },
  )

  return {
    isVerifiedDeveloper: query.data ?? false,
    isLoading: query.isPending,
    error: query.error,
  }
}

export default useVerifiedDeveloper
