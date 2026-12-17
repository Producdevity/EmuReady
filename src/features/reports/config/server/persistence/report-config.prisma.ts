import { type Prisma } from '@orm/client'

export const REPORT_CONFIG_SELECT = {
  id: true,
  authorId: true,
  emulatorId: true,
  game: { select: { title: true, system: { select: { name: true } } } },
  emulator: { select: { name: true } },
  customFieldValues: {
    select: { value: true, customFieldDefinition: { select: { name: true } } },
  },
} satisfies Prisma.ListingSelect & Prisma.PcListingSelect

export type ReportConfigRecord = Prisma.ListingGetPayload<{ select: typeof REPORT_CONFIG_SELECT }>
