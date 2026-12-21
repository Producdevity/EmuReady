import { z } from 'zod'
import { ListingType } from '@/schemas/common'

export const GetReportMuteSchema = z.object({ kind: ListingType, reportId: z.uuid() })
export const SetReportMuteSchema = GetReportMuteSchema.extend({ muted: z.boolean() })

export const ReportMuteSchema = z.object({ muted: z.boolean() })
export const ReportMuteStateSchema = ReportMuteSchema.extend({ canMute: z.boolean() })
