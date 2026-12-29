import * as z from 'zod'
import { HUMAN_VERIFICATION_TOKEN_MAX_LENGTH } from './constants'

export const HumanVerificationFields = {
  humanVerificationToken: z.string().max(HUMAN_VERIFICATION_TOKEN_MAX_LENGTH).optional(),
}
