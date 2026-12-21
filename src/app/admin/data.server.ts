import 'server-only'

import { prisma } from '@/server/db'
import { VerifiedDeveloperRepository } from '@/server/repositories/verified-developers.repository'
import { getDeveloperNavItems, type AdminNavItem } from './data'

export async function getDeveloperNavItemsForUser(userId: string): Promise<AdminNavItem[]> {
  return getDeveloperNavItems(await new VerifiedDeveloperRepository(prisma).emulatorIds(userId))
}
