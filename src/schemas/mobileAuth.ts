import * as z from 'zod'

export const ValidateTokenSchema = z.object({
  token: z.string().min(1, 'Token is required'),
})

export const ValidateTokenOutputSchema = z.object({
  valid: z.boolean(),
  userId: z.string().nullable(),
  expiresAt: z.date().nullable(),
})

export const UpdateMobileProfileSchema = z.object({
  firstName: z.string().min(1).max(50).optional(),
  lastName: z.string().min(1).max(50).optional(),
  profileImageUrl: z.url().optional(),
})

export const DeleteMobileAccountSchema = z.object({
  confirmationText: z.literal('DELETE', { error: 'Please type DELETE to confirm' }),
})

export const MobileSessionSchema = z.object({
  // Accepted from older app builds; the server neither reads nor stores it.
  deviceInfo: z
    .object({
      deviceId: z.string().optional(),
      platform: z.enum(['ios', 'android']),
      appVersion: z.string().optional(),
      osVersion: z.string().optional(),
    })
    .optional(),
})
