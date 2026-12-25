import * as z from 'zod'
import { ReportTargetSchema } from '@/features/reports/shared/report.schemas'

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

export const DeveloperVerificationSchema = VerificationSchema.extend({
  reportId: z.string(),
  developer: VerificationDeveloperSchema,
})

export const MobileDeveloperVerificationSchema = VerificationSchema.extend({
  listingId: z.string(),
  developer: VerificationDeveloperSchema.extend({ profileImage: z.string().nullable() }),
})

export const VerifyReportSchema = ReportTargetSchema.extend({ notes: z.string().nullish() })

export const RemoveDeveloperVerificationSchema = z.object({ verificationId: z.uuid() })

export const VerificationRemovedSchema = z.object({ message: z.string() })
