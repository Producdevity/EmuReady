import { type Prisma } from '@orm/client'

export const HANDHELD_CONFIG_SELECT = {
  id: true,
  authorId: true,
  emulatorId: true,
  game: { select: { title: true, system: { select: { name: true } } } },
  emulator: { select: { name: true } },
  customFieldValues: {
    select: { value: true, customFieldDefinition: { select: { name: true } } },
  },
} satisfies Prisma.ListingSelect
