import * as z from 'zod'
import { ListingType } from '@/schemas/common'

export const GetReportMuteSchema = z.object({ kind: ListingType, reportId: z.uuid() })
export const SetReportMuteSchema = GetReportMuteSchema.extend({ muted: z.boolean() })

export const ReportMuteStateSchema = z.object({ muted: z.boolean(), canMute: z.boolean() })
