import { z } from 'zod'

const VerificationDeveloperSchema = z.object({
  id: z.string(),
  name: z.string().nullable(),
})

const VerificationSchema = z.object({
  id: z.string(),
  verifiedBy: z.string(),
  verifiedAt: z.date(),
  notes: z.string().nullable(),
})

export const HandheldDeveloperVerificationSchema = VerificationSchema.extend({
  listingId: z.string(),
  developer: VerificationDeveloperSchema,
})

export const PcDeveloperVerificationSchema = VerificationSchema.extend({
  pcListingId: z.string(),
  developer: VerificationDeveloperSchema,
})

export const RemovedPcDeveloperVerificationSchema = VerificationSchema.extend({
  pcListingId: z.string(),
})

export const MobileDeveloperVerificationSchema = HandheldDeveloperVerificationSchema.extend({
  developer: VerificationDeveloperSchema.extend({ profileImage: z.string().nullable() }),
})

export const VerificationRemovedSchema = z.object({ message: z.string() })
