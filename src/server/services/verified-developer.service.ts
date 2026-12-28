import { AppError, ResourceError } from '@/lib/errors'
import { VerifiedDeveloperRepository } from '@/server/repositories/verified-developers.repository'
import { paginationResult, resolvePagination } from '@/server/utils/pagination'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role, type PrismaClient } from '@orm/client'

interface ListInput {
  emulatorId?: string | null
  userId?: string | null
  emulatorFilter?: string | null
  search?: string | null
  page: number
  limit: number
}

interface VerifyInput {
  userId: string
  emulatorId: string
  notes?: string | null
  verifierId: string
}

interface UpdateInput {
  id: string
  emulatorId: string
  notes?: string | null
}

function displayName(user: { name: string | null; email: string }): string {
  return user.name || user.email
}

export class VerifiedDeveloperService {
  constructor(private readonly repository: VerifiedDeveloperRepository) {}

  async list(input: ListInput) {
    const pagination = resolvePagination(input)
    const { records, total } = await this.repository.page(
      {
        emulatorId: input.emulatorFilter || input.emulatorId,
        userId: input.userId,
        search: input.search,
      },
      { skip: pagination.skip, take: pagination.take },
    )
    return {
      verifiedDevelopers: records,
      pagination: paginationResult(total, pagination),
    }
  }

  async verify(input: VerifyInput) {
    const user = await this.repository.findCandidate(input.userId)
    if (!user) return ResourceError.user.notFound()
    if (!roleIncludesRole(user.role, Role.DEVELOPER)) {
      return ResourceError.verifiedDeveloper.userMustBeDeveloper(displayName(user), user.role)
    }

    const emulator = await this.repository.findEmulator(input.emulatorId)
    if (!emulator) return ResourceError.emulator.notFound()

    if (await this.repository.isVerified(input.userId, input.emulatorId)) {
      return AppError.conflict(
        `${displayName(user)} is already a verified developer for ${emulator.name}`,
      )
    }

    return this.repository.create({
      userId: input.userId,
      emulatorId: input.emulatorId,
      verifiedBy: input.verifierId,
      notes: input.notes,
    })
  }

  async update(input: UpdateInput) {
    const subject = await this.repository.findSubject(input.id)
    if (!subject) return ResourceError.verifiedDeveloper.notFound()
    if (!roleIncludesRole(subject.user.role, Role.DEVELOPER)) {
      return ResourceError.verifiedDeveloper.userMustBeDeveloperToRemove(
        displayName(subject.user),
        subject.user.role,
      )
    }

    const emulator = await this.repository.findEmulator(input.emulatorId)
    if (!emulator) return ResourceError.emulator.notFound()

    if (
      input.emulatorId !== subject.emulatorId &&
      (await this.repository.isVerified(subject.userId, input.emulatorId))
    ) {
      return AppError.conflict(
        `${displayName(subject.user)} is already a verified developer for ${emulator.name}`,
      )
    }

    const verifiedDeveloper = await this.repository.update(input.id, {
      emulatorId: input.emulatorId,
      notes: input.notes,
    })
    return { message: 'Verified developer updated successfully', verifiedDeveloper }
  }

  async remove(id: string) {
    const subject = await this.repository.findSubject(id)
    if (!subject) return ResourceError.verifiedDeveloper.notFound()
    await this.repository.delete(id)
    return {
      message: `Removed ${displayName(subject.user)} as verified developer for ${subject.emulator.name}`,
    }
  }
}

export function createVerifiedDeveloperService(prisma: PrismaClient): VerifiedDeveloperService {
  return new VerifiedDeveloperService(new VerifiedDeveloperRepository(prisma))
}
