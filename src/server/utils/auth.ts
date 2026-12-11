import { auth } from '@clerk/nextjs/server'
import { prisma } from '@/server/db'
import type { Nullable } from '@/types/utils'
import type { Role } from '@orm/client'

interface User {
  id: string
  email: string
  name: Nullable<string>
  role: Role
}

export async function getCurrentUser(): Promise<Nullable<User>> {
  const { userId } = await auth()

  if (!userId) return null

  return prisma.user.findUnique({
    where: { clerkId: userId },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
    },
  })
}
