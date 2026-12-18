import { ResourceError } from '@/lib/errors'
import { TRUST_ACTIONS } from '@/lib/trust/config'
import { type ListingType } from '@/schemas/common'
import { VerifiedDeveloperRepository } from '@/server/repositories/verified-developers.repository'
import { isModerator } from '@/utils/permissions'
import { type Role, TrustAction, type TrustActionLog } from '@orm'
import { type PrismaClient } from '@orm/client'
import { DeveloperVerificationRepository } from './developer-verification.repository'
import {
  verificationTrustMetadata,
  type VerificationTarget,
} from './persistence/developer-verification.prisma'

interface VerifyInput {
  reportType: ListingType
  reportId: string
  actorId: string
  notes?: string | null
}

// By report, the actor removes their own verification. By id, moderators may remove anyone's.
type UnverifyInput = { reportType: ListingType; actorId: string } & (
  { reportId: string } | { verificationId: string; requestingUserRole: Role }
)

function contribution(history: Pick<TrustActionLog, 'weight'>[]) {
  return history.reduce((total, entry) => total + entry.weight, 0)
}

export class DeveloperVerificationService {
  constructor(
    private readonly repository: DeveloperVerificationRepository,
    private readonly developers: Pick<VerifiedDeveloperRepository, 'isVerified'>,
  ) {}

  async verify(input: VerifyInput) {
    return this.repository.transaction(async (repository) => {
      const report = await repository.findReport(input.reportType, input.reportId)
      if (!report) return ResourceError.report(input.reportType).notFound()
      if (!(await this.developers.isVerified(input.actorId, report.emulatorId))) {
        return ResourceError.verifiedDeveloper.mustBeVerifiedToVerify(report.emulator.name)
      }
      if (report.authorId === input.actorId) {
        return ResourceError.verifiedDeveloper.cannotVerifyOwnListings()
      }
      const target: VerificationTarget = {
        reportType: input.reportType,
        reportId: input.reportId,
        developerId: input.actorId,
      }
      if (await repository.findByDeveloper(target)) {
        return ResourceError.verifiedDeveloper.alreadyVerifiedListing()
      }
      const verification = await repository.create(target, input.notes ?? null)
      if (report.authorId === null) return verification

      const history = await repository.trustHistory(report.authorId, target)
      if (contribution(history) === 0) {
        await repository.appendTrust({
          userId: report.authorId,
          action: TrustAction.LISTING_DEVELOPER_VERIFIED,
          weight: TRUST_ACTIONS[TrustAction.LISTING_DEVELOPER_VERIFIED].weight,
          metadata: verificationTrustMetadata(target),
        })
      }
      await repository.recordVerified(target)
      return verification
    })
  }

  async unverify(input: UnverifyInput) {
    return this.repository.transaction(async (repository) => {
      const verification =
        'verificationId' in input
          ? await repository.find(input.reportType, input.verificationId)
          : await repository.findByDeveloper({
              reportType: input.reportType,
              reportId: input.reportId,
              developerId: input.actorId,
            })
      if (!verification) return ResourceError.verification.notFound()
      const moderatorOverride = 'verificationId' in input && isModerator(input.requestingUserRole)
      if (verification.verifiedBy !== input.actorId && !moderatorOverride) {
        return ResourceError.verification.canOnlyRemoveOwn()
      }
      await repository.delete(input.reportType, verification.id)
      if (verification.authorId === null) return verification

      const target: VerificationTarget = {
        reportType: input.reportType,
        reportId: verification.reportId,
        developerId: verification.verifiedBy,
      }
      // Verifications created before trust was applied on every path have nothing to reverse.
      const credited = contribution(await repository.trustHistory(verification.authorId, target))
      if (credited > 0) {
        await repository.appendTrust({
          userId: verification.authorId,
          action: TrustAction.ADMIN_ADJUSTMENT_NEGATIVE,
          weight: -credited,
          metadata: { ...verificationTrustMetadata(target), reversedContribution: credited },
        })
      }
      return verification
    })
  }
}

export function createDeveloperVerificationService(prisma: PrismaClient) {
  return new DeveloperVerificationService(
    new DeveloperVerificationRepository(prisma),
    new VerifiedDeveloperRepository(prisma),
  )
}
