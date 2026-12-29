import * as z from 'zod'
import { ReportCountSchema } from '@/features/reports/shared/rated-hardware.schemas'

export const GetGameReportFacetsSchema = z.object({ gameId: z.uuid() })

export const GameReportFacetsSchema = z.object({
  handheld: z.object({
    total: ReportCountSchema,
    devices: z.array(
      z.object({ id: z.uuid(), socId: z.uuid().nullable(), count: ReportCountSchema }),
    ),
  }),
  pc: z.object({ total: ReportCountSchema }),
})

export type GameReportFacets = z.output<typeof GameReportFacetsSchema>
