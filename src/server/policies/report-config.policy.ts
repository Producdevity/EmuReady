import { AppError } from '@/lib/errors'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm/client'

/**
 * Who may download the config file of a Handheld or PC Report: admins, and developers verified for
 * the report's emulator.
 */
export function assertCanRequestReportConfigs(role: Role): void {
  if (!roleIncludesRole(role, Role.DEVELOPER)) {
    AppError.forbidden('Admin or Developer access required')
  }
}

export function assertCanViewReportConfig(viewer: {
  role: Role
  isVerifiedForEmulator: boolean
}): void {
  assertCanRequestReportConfigs(viewer.role)
  if (roleIncludesRole(viewer.role, Role.ADMIN) || viewer.isVerifiedForEmulator) return
  AppError.forbidden('You can only view configs for emulators you are verified for')
}
