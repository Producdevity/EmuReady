import { createPermissionLogService } from '@/features/permissions/server/permission-log.service'
import {
  GetPermissionLogsSchema,
  GetPermissionLogByIdSchema,
  GetPermissionTimelineSchema,
  GetUserPermissionActivitySchema,
  ExportPermissionLogsSchema,
} from '@/schemas/permission'
import { createTRPCRouter, permissionProcedure } from '@/server/api/trpc'
import { PERMISSIONS } from '@/utils/permission-system'

const viewPermissionLogsProcedure = permissionProcedure(PERMISSIONS.VIEW_PERMISSION_LOGS)

export const permissionLogsRouter = createTRPCRouter({
  get: viewPermissionLogsProcedure
    .input(GetPermissionLogsSchema)
    .query(({ ctx, input }) => createPermissionLogService(ctx.prisma).list(input)),

  stats: viewPermissionLogsProcedure.query(({ ctx }) =>
    createPermissionLogService(ctx.prisma).stats(),
  ),

  byId: viewPermissionLogsProcedure
    .input(GetPermissionLogByIdSchema)
    .query(({ ctx, input }) => createPermissionLogService(ctx.prisma).byId(input.id)),

  timeline: viewPermissionLogsProcedure
    .input(GetPermissionTimelineSchema)
    .query(({ ctx, input }) =>
      createPermissionLogService(ctx.prisma).timeline(input.permissionId, input.limit),
    ),

  userActivity: viewPermissionLogsProcedure
    .input(GetUserPermissionActivitySchema)
    .query(({ ctx, input }) =>
      createPermissionLogService(ctx.prisma).userActivity(input.userId, input.limit),
    ),

  export: viewPermissionLogsProcedure
    .input(ExportPermissionLogsSchema)
    .query(({ ctx, input }) => createPermissionLogService(ctx.prisma).export(input)),
})
