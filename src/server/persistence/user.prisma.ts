import { type z } from 'zod'
import { type PublicAuthorSchema } from '@/schemas/common'

export const USER_PUBLIC_IDENTITY_SELECT = {
  id: true,
  name: true,
  profileImage: true,
} satisfies Record<keyof z.output<typeof PublicAuthorSchema>, true>
