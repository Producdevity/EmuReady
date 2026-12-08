import { type AdminCreateReleaseInput } from '@/schemas/releasesAdmin'
import { recordReleasePublished } from '@/server/notifications/events/broadcast-events'
import { ReleasesRepository } from '@/server/repositories/releases.repository'
import { type PrismaClient } from '@orm/client'

export class ReleaseService {
  constructor(private readonly prisma: PrismaClient) {}

  // Stable releases notify every user, in the transaction that creates the release.
  async create(actorId: string, input: AdminCreateReleaseInput) {
    return this.prisma.$transaction(async (tx) => {
      const release = await new ReleasesRepository(tx).create(input)
      if (input.channel === 'stable') {
        await recordReleasePublished(tx, {
          releaseId: release.id,
          versionName: input.versionName,
          actorId,
        })
      }
      return release
    })
  }
}
