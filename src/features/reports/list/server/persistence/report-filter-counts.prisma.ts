import { type Prisma } from '@orm/client'

export const DEVICE_SOC_SELECT = { id: true, socId: true } satisfies Prisma.DeviceSelect
export const SOC_ID_SELECT = { id: true } satisfies Prisma.SoCSelect
