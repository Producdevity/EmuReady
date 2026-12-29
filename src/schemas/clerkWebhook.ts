import * as z from 'zod'

export const ClerkUserIdSchema = z.object({ id: z.string().min(1) })

export const ClerkUserUpdatedSchema = ClerkUserIdSchema.extend({
  username: z.string().nullish(),
  email_addresses: z.array(z.object({ id: z.string(), email_address: z.string() })),
  primary_email_address_id: z.string().nullish(),
  public_metadata: z.object({ role: z.unknown().optional() }).nullish(),
  has_image: z.boolean(),
  image_url: z.string().nullish(),
})

export type ClerkUserId = z.output<typeof ClerkUserIdSchema>
export type ClerkUserUpdated = z.output<typeof ClerkUserUpdatedSchema>
