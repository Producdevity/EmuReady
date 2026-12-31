import * as z from 'zod'
import { MAX_GAME_TITLE_LENGTH } from '@/schemas/game'
import { getGameImageUrlValidationError } from '@/utils/imageUrls'

const imageUrlSchema = z
  .string()
  .transform((val) => val.trim())
  .refine((val) => !getGameImageUrlValidationError(val), {
    error: 'Must be a valid HTTPS image URL',
  })
  .transform((val) => val || null)
  .optional()

const updateGameSchema = z.object({
  title: z
    .string()
    .min(1, 'Title is required')
    .max(MAX_GAME_TITLE_LENGTH, `Title must be ${MAX_GAME_TITLE_LENGTH} characters or fewer`),
  systemId: z.uuid('Please select a system'),
  imageUrl: imageUrlSchema,
  boxartUrl: imageUrlSchema,
  bannerUrl: imageUrlSchema,
  isErotic: z.boolean().optional(),
})

export default updateGameSchema
