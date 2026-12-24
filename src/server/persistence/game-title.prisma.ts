import { escapeLikePattern } from '@/server/utils/query-builders'
import { normalizeString } from '@/utils/text'
import { type Prisma } from '@orm/client'

/** Every word must be in the title, in any order; accents do not matter. */
export function gameTitleWhere(title: string | null | undefined): Prisma.GameWhereInput {
  const words = normalizeString(title ?? '')
    .split(/\s+/)
    .filter(Boolean)
  if (words.length === 0) return {}
  return {
    AND: words.map((word) => ({ normalizedTitle: { contains: escapeLikePattern(word) } })),
  }
}
