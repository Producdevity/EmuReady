import { type z } from 'zod'
import { AppError, ResourceError } from '@/lib/errors'
import { type UpdateEmulatorSchema, type UpdateSupportedSystemsSchema } from '@/schemas/emulator'
import { type RoleHolder } from '@/server/auth/actor'
import { canManageEmulator } from '@/server/policies/emulator-management.policy'
import { EmulatorsRepository } from '@/server/repositories/emulators.repository'
import { SystemsRepository } from '@/server/repositories/systems.repository'
import { VerifiedDeveloperRepository } from '@/server/repositories/verified-developers.repository'
import { roleIncludesRole } from '@/utils/permission-system'
import { type PrismaClient, Role } from '@orm/client'

class EmulatorService {
  constructor(
    private readonly emulators: EmulatorsRepository,
    private readonly systems: SystemsRepository,
    private readonly developers: VerifiedDeveloperRepository,
  ) {}

  async update(actor: RoleHolder, input: z.output<typeof UpdateEmulatorSchema>) {
    const { id, ...data } = input
    if (!(await canManageEmulator(actor, id, this.developers))) {
      return ResourceError.emulator.canOnlyManageVerified()
    }
    await this.emulators.update(id, data)
  }

  async delete(actor: RoleHolder, id: string) {
    if (!roleIncludesRole(actor.role, Role.ADMIN)) {
      return ResourceError.emulator.requiresPermissionToDelete()
    }
    await this.emulators.delete(id)
  }

  async updateSupportedSystems(input: z.output<typeof UpdateSupportedSystemsSchema>) {
    const { emulatorId, systemIds } = input
    const emulator = await this.emulators.byId(emulatorId, { minimal: true })
    if (!emulator) return ResourceError.emulator.notFound()

    const knownIds = new Set(await this.systems.findExistingIds(systemIds))
    if (knownIds.size !== systemIds.length) {
      const invalidIds = systemIds.filter((id) => !knownIds.has(id))
      return AppError.badRequest(`One or more system IDs are invalid: ${invalidIds.join(', ')}.`)
    }

    await this.emulators.updateSupportedSystems(emulatorId, systemIds)
  }
}

export function createEmulatorService(prisma: PrismaClient) {
  return new EmulatorService(
    new EmulatorsRepository(prisma),
    new SystemsRepository(prisma),
    new VerifiedDeveloperRepository(prisma),
  )
}
