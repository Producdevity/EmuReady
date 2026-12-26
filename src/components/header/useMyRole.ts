import { useUser } from '@clerk/nextjs'
import { api } from '@/lib/api'

/** The role in the database. The copy in the session of the sign-in can be out of date. */
export function useMyRole() {
  const { user } = useUser()
  const userQuery = api.users.me.useQuery(undefined, { enabled: Boolean(user) })

  return user ? (userQuery.data?.role ?? null) : null
}
