import { type Prisma } from '@orm/client'

const BRANDED_SELECT = { id: true, modelName: true, brand: { select: { name: true } } } as const

export const HARDWARE_OPTION_SELECT = BRANDED_SELECT satisfies Prisma.CpuSelect & Prisma.GpuSelect

export const DEVICE_OPTION_SELECT = {
  ...BRANDED_SELECT,
  soc: { select: { id: true, name: true } },
} satisfies Prisma.DeviceSelect

export const SOC_OPTION_SELECT = {
  id: true,
  name: true,
  manufacturer: true,
} satisfies Prisma.SoCSelect

export const SYSTEM_OPTION_SELECT = { id: true, name: true } satisfies Prisma.SystemSelect

export const EMULATOR_OPTION_SELECT = {
  id: true,
  name: true,
  logo: true,
  systems: { select: { name: true }, orderBy: { name: 'asc' } },
} satisfies Prisma.EmulatorSelect
