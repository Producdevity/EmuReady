import { GetAuditLogByIdSchema, GetAuditLogsSchema } from '@/schemas/audit'
import { createTRPCRouter, permissionProcedure } from '@/server/api/trpc'
import { AuditLogsRepository } from '@/server/repositories/audit-logs.repository'
import { PERMISSIONS } from '@/utils/permission-system'

export const auditLogsRouter = createTRPCRouter({
  get: permissionProcedure(PERMISSIONS.VIEW_LOGS)
    .input(GetAuditLogsSchema)
    .query(({ ctx, input }) => new AuditLogsRepository(ctx.prisma).list(input)),

  stats: permissionProcedure(PERMISSIONS.VIEW_LOGS).query(async ({ ctx }) => {
    return { summary: await new AuditLogsRepository(ctx.prisma).stats() }
  }),

  byId: permissionProcedure(PERMISSIONS.VIEW_LOGS)
    .input(GetAuditLogByIdSchema)
    .query(({ ctx, input }) => new AuditLogsRepository(ctx.prisma).byId(input.id)),
})
