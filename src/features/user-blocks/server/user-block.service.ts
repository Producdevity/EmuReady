import { ResourceError } from '@/lib/errors'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import {
  type BlockListQuery,
  UserBlockRepository,
} from '@/server/repositories/user-block.repository'

export class UserBlockService {
  constructor(private readonly repository: UserBlockRepository) {}

  async block(blockerId: string, blockedId: string): Promise<void> {
    if (blockerId === blockedId) return ResourceError.social.cannotBlockSelf()
    await this.repository.block(blockerId, blockedId)
  }

  async unblock(blockerId: string, blockedId: string): Promise<void> {
    await this.repository.unblock(blockerId, blockedId)
  }

  list(blockerId: string, query: BlockListQuery) {
    return this.repository.listBlocked(blockerId, query)
  }

  hiddenUserIds(viewerId: string | null | undefined): Promise<string[]> {
    if (!viewerId) return Promise.resolve([])
    return this.repository.hiddenUserIds(viewerId)
  }

  relation(viewerId: string, targetId: string) {
    return this.repository.relation(viewerId, targetId)
  }

  async assertCanInteract(
    actorId: string,
    contentAuthorIds: readonly (string | null | undefined)[],
  ): Promise<void> {
    const targets = [
      ...new Set(contentAuthorIds.filter((id): id is string => Boolean(id) && id !== actorId)),
    ]
    if (await this.repository.existsBetween(actorId, targets)) {
      return ResourceError.social.userBlocked()
    }
  }

  // Votes cast before a block stay removable.
  async assertCanVote(
    actorId: string,
    contentAuthorIds: readonly (string | null | undefined)[],
    vote: { existing: boolean | null; next: boolean | null },
  ): Promise<void> {
    const removesExistingVote =
      vote.existing !== null && (vote.next === null || vote.next === vote.existing)
    if (removesExistingVote) return
    await this.assertCanInteract(actorId, contentAuthorIds)
  }

  async assertReportVisible(
    viewerId: string | null | undefined,
    authorId: string | null,
  ): Promise<void> {
    if (!viewerId || !authorId || viewerId === authorId) return
    const relation = await this.repository.reportRelation(viewerId, authorId)
    if (relation.viewerBlockedTarget) return ResourceError.userBlock.reportAuthorBlocked(authorId)
    if (relation.targetBlockedViewer) return ResourceError.userBlock.reportUnavailable()
  }
}

export function createUserBlockService(prisma: PrismaRepositoryClient): UserBlockService {
  return new UserBlockService(new UserBlockRepository(prisma))
}
