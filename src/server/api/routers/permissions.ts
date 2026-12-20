import { createPermissionService } from '@/features/permissions/server/permission.service'
import {
  AssignPermissionToRoleSchema,
  BulkPermissionActionSchema,
  BulkUpdateRolePermissionsSchema,
  CreatePermissionSchema,
  DeletePermissionSchema,
  GetAllPermissionsSchema,
  GetPermissionByIdSchema,
  GetPermissionMatrixSchema,
  GetRolePermissionsSchema,
  RemovePermissionFromRoleSchema,
  UpdatePermissionSchema,
} from '@/schemas/permission'
import {
  accessAdminPanelProcedure,
  createTRPCRouter,
  managePermissionsProcedure,
} from '@/server/api/trpc'

export const permissionsRouter = createTRPCRouter({
  get: accessAdminPanelProcedure
    .input(GetAllPermissionsSchema)
    .query(({ ctx, input }) => createPermissionService(ctx.prisma).list(input)),

  byId: accessAdminPanelProcedure
    .input(GetPermissionByIdSchema)
    .query(({ ctx, input }) => createPermissionService(ctx.prisma).byId(input.id)),

  create: managePermissionsProcedure
    .input(CreatePermissionSchema)
    .mutation(({ ctx, input }) =>
      createPermissionService(ctx.prisma).create(ctx.session.user.id, input),
    ),

  update: managePermissionsProcedure
    .input(UpdatePermissionSchema)
    .mutation(({ ctx, input }) =>
      createPermissionService(ctx.prisma).update(ctx.session.user.id, input),
    ),

  delete: managePermissionsProcedure
    .input(DeletePermissionSchema)
    .mutation(({ ctx, input }) =>
      createPermissionService(ctx.prisma).delete(ctx.session.user.id, input.id),
    ),

  getRolePermissions: accessAdminPanelProcedure
    .input(GetRolePermissionsSchema)
    .query(({ ctx, input }) => createPermissionService(ctx.prisma).rolePermissions(input)),

  assignPermissionToRole: managePermissionsProcedure
    .input(AssignPermissionToRoleSchema)
    .mutation(({ ctx, input }) =>
      createPermissionService(ctx.prisma).assignToRole(ctx.session.user.id, input),
    ),

  removePermissionFromRole: managePermissionsProcedure
    .input(RemovePermissionFromRoleSchema)
    .mutation(({ ctx, input }) =>
      createPermissionService(ctx.prisma).removeFromRole(ctx.session.user.id, input),
    ),

  bulkUpdateRolePermissions: managePermissionsProcedure
    .input(BulkUpdateRolePermissionsSchema)
    .mutation(({ ctx, input }) =>
      createPermissionService(ctx.prisma).replaceRolePermissions(ctx.session.user.id, input),
    ),

  getPermissionMatrix: accessAdminPanelProcedure
    .input(GetPermissionMatrixSchema)
    .query(({ ctx, input }) => createPermissionService(ctx.prisma).matrix(input)),

  bulkAction: managePermissionsProcedure
    .input(BulkPermissionActionSchema)
    .mutation(({ ctx, input }) =>
      createPermissionService(ctx.prisma).bulkAction(ctx.session.user.id, input),
    ),
})
