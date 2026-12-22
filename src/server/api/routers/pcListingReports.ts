import {
  FlagIdSchema,
  FlagPageQuerySchema,
  PcFlagSchema,
  PcModerationFlagPageSchema,
} from '@/features/reports/flag/shared/report-flag.schemas'
import { reportFlags } from '@/server/api/reports-composition'
import { createTRPCRouter, permissionProcedure } from '@/server/api/trpc'
import { PERMISSIONS } from '@/utils/permission-system'
import { reportFlagProcedures } from './reports/flag-procedures'

export const pcListingReportsRouter = createTRPCRouter({
  ...reportFlagProcedures('pc'),

  get: permissionProcedure(PERMISSIONS.VIEW_USER_BANS)
    .input(FlagPageQuerySchema)
    .output(PcModerationFlagPageSchema)
    .query(({ ctx, input }) => reportFlags(ctx.prisma, 'pc').page(input)),

  byId: permissionProcedure(PERMISSIONS.VIEW_USER_BANS)
    .input(FlagIdSchema)
    .output(PcFlagSchema)
    .query(({ ctx, input }) => reportFlags(ctx.prisma, 'pc').find(input.id)),
})
