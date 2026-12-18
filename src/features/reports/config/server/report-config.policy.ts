import { AppError } from '@/lib/errors'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm/client'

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
