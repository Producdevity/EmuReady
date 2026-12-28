import { z } from 'zod'

const DISPLAY_NAME_LENGTH = { min: 2, max: 50 }

export const DisplayNameSchema = z
  .string()
  .trim()
  .normalize('NFC')
  .min(DISPLAY_NAME_LENGTH.min, `Use at least ${DISPLAY_NAME_LENGTH.min} characters.`)
  .max(DISPLAY_NAME_LENGTH.max, `Use ${DISPLAY_NAME_LENGTH.max} characters or fewer.`)
  .regex(
    /^(?=.*[\p{L}\p{N}])(?!.*\p{Default_Ignorable_Code_Point})[\p{L}\p{M}\p{N} ._-]+$/u,
    'Use only letters, numbers, spaces, dots, underscores and hyphens.',
  )
