import * as z from 'zod'

export const RevokeSessionSchema = z.object({
  sessionId: z.string().min(1),
})
