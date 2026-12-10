const PAGE_SIZE = 500

/**
 * Clerk records when someone last used their own account. Our database only knows what happened to
 * an account, which includes votes by other people.
 */
export async function listActiveClerkIds(since: Date): Promise<string[]> {
  const { clerkClient } = await import('@clerk/nextjs/server')
  const clerk = await clerkClient()
  const clerkIds = new Set<string>()

  for (let offset = 0; ; offset += PAGE_SIZE) {
    const page = await clerk.users.getUserList({
      last_active_at_since: since.getTime(),
      orderBy: '+created_at',
      limit: PAGE_SIZE,
      offset,
    })
    for (const user of page.data) clerkIds.add(user.id)
    if (page.data.length < PAGE_SIZE) return [...clerkIds]
  }
}
