import { Prisma } from '@orm/client'

/**
 * The same reports as `publicHandheldReportsWhere`: approved, not deleted, of an approved game and
 * not of a banned author.
 */
export function fromPublicReports(showNsfw: boolean): Prisma.Sql {
  return Prisma.sql`
    FROM "Listing" report
    JOIN "Game" game ON game."id" = report."gameId" AND game."status" = 'APPROVED'
      ${showNsfw ? Prisma.empty : Prisma.sql`AND NOT game."isErotic"`}
    JOIN "Device" device ON device."id" = report."deviceId"
    JOIN "PerformanceScale" scale ON scale."id" = report."performanceId"
    WHERE report."status" = 'APPROVED' AND report."deleted_at" IS NULL
      AND NOT EXISTS (
        SELECT 1 FROM "user_bans" ban
        WHERE ban."userId" = report."authorId" AND ban."isActive"
          AND (ban."expiresAt" IS NULL OR ban."expiresAt" > NOW())
      )
  `
}

export const HARDWARE_EMULATOR_SELECT = {
  id: true,
  name: true,
  logo: true,
  systems: { select: { id: true, name: true, key: true } },
} satisfies Prisma.EmulatorSelect

export const HARDWARE_DEVICE_SELECT = {
  id: true,
  modelName: true,
  brand: { select: { id: true, name: true } },
  soc: {
    select: {
      id: true,
      name: true,
      manufacturer: true,
      architecture: true,
      processNode: true,
      gpuModel: true,
    },
  },
} satisfies Prisma.DeviceSelect

export type HardwareEmulator = Prisma.EmulatorGetPayload<{
  select: typeof HARDWARE_EMULATOR_SELECT
}>
export type HardwareDevice = Prisma.DeviceGetPayload<{ select: typeof HARDWARE_DEVICE_SELECT }>
