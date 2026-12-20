import { roleIncludesRole } from '@/utils/permission-system'
import { Role, type Prisma } from '@orm/client'

interface AdultContentViewer {
  role?: Role | null
  showNsfw?: boolean | null
}

/** Moderators review adult games, so they see them whatever their own setting is. */
export function canSeeAdultGames(viewer: AdultContentViewer | null | undefined): boolean {
  return viewer?.showNsfw === true || roleIncludesRole(viewer?.role, Role.MODERATOR)
}

export function adultGamesWhere(showAdultGames: boolean | null | undefined): Prisma.GameWhereInput {
  return showAdultGames === true ? {} : { isErotic: false }
}
