import {
  CreateFlagSchema,
  FlagCreatedSchema,
  FlagDeletedSchema,
  FlagIdSchema,
  FlagStatsSchema,
  FlagStatusChangedSchema,
  UpdateFlagStatusSchema,
} from '@/features/reports/flag/shared/report-flag.schemas'
import { type ListingType } from '@/schemas/common'
import { reportFlags } from '@/server/api/reports-composition'
import { permissionProcedure, protectedProcedure } from '@/server/api/trpc'
import { PERMISSIONS } from '@/utils/permission-system'

export function reportFlagProcedures(reportType: ListingType) {
  return {
    stats: permissionProcedure(PERMISSIONS.VIEW_STATISTICS)
      .output(FlagStatsSchema)
      .query(({ ctx }) => reportFlags(ctx.prisma, reportType).stats()),

    create: protectedProcedure
      .input(CreateFlagSchema)
      .output(FlagCreatedSchema)
      .mutation(({ ctx, input }) =>
        reportFlags(ctx.prisma, reportType).create(input, ctx.session.user),
      ),

    updateStatus: permissionProcedure(PERMISSIONS.MANAGE_USER_BANS)
      .input(UpdateFlagStatusSchema)
      .output(FlagStatusChangedSchema)
      .mutation(({ ctx, input }) =>
        reportFlags(ctx.prisma, reportType).changeStatus(input, ctx.session.user.id),
      ),

    delete: permissionProcedure(PERMISSIONS.MANAGE_USER_BANS)
      .input(FlagIdSchema)
      .output(FlagDeletedSchema)
      .mutation(({ ctx, input }) => reportFlags(ctx.prisma, reportType).delete(input.id)),
  }
}
