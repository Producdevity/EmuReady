import { type Prisma } from '@orm/client'

export const GAME_SYSTEM_SELECT = { id: true, systemId: true } satisfies Prisma.GameSelect
export const DEVICE_SOC_SELECT = { id: true, socId: true } satisfies Prisma.DeviceSelect
export const SOC_ID_SELECT = { id: true } satisfies Prisma.SoCSelect
export const RATING_SELECT = { id: true, rank: true } satisfies Prisma.PerformanceScaleSelect
