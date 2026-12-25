import type { Prisma } from '@orm/client'

export const BRANDED_HARDWARE_SELECT = {
  id: true,
  modelName: true,
  brand: { select: { name: true } },
} as const satisfies Prisma.DeviceSelect & Prisma.CpuSelect & Prisma.GpuSelect

export const DEVICE_FACET_SELECT = {
  ...BRANDED_HARDWARE_SELECT,
  soc: { select: { id: true, name: true } },
} satisfies Prisma.DeviceSelect

export const EMULATOR_FACET_SELECT = {
  id: true,
  name: true,
  logo: true,
} satisfies Prisma.EmulatorSelect

export const PERFORMANCE_FACET_SELECT = {
  id: true,
  label: true,
  rank: true,
} satisfies Prisma.PerformanceScaleSelect
