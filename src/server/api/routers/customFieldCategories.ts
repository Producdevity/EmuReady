import { createCustomFieldCategoryService } from '@/features/emulators/custom-field-categories/server/category.service'
import {
  CreateCustomFieldCategorySchema,
  GetCustomFieldCategoriesByEmulatorSchema,
  GetCustomFieldCategoryByIdSchema,
  UpdateCustomFieldCategorySchema,
  DeleteCustomFieldCategorySchema,
  UpdateCustomFieldCategoryOrderSchema,
} from '@/schemas/customFieldCategory'
import { createTRPCRouter, protectedProcedure, permissionProcedure } from '@/server/api/trpc'
import { PERMISSIONS } from '@/utils/permission-system'

const manageCustomFieldsProcedure = permissionProcedure(PERMISSIONS.MANAGE_CUSTOM_FIELDS)

export const customFieldCategoryRouter = createTRPCRouter({
  create: manageCustomFieldsProcedure
    .input(CreateCustomFieldCategorySchema)
    .mutation(({ ctx, input }) =>
      createCustomFieldCategoryService(ctx.prisma).create(ctx.session.user, input),
    ),

  getByEmulator: protectedProcedure
    .input(GetCustomFieldCategoriesByEmulatorSchema)
    .query(({ ctx, input }) =>
      createCustomFieldCategoryService(ctx.prisma).listByEmulator(input.emulatorId),
    ),

  byId: protectedProcedure
    .input(GetCustomFieldCategoryByIdSchema)
    .query(({ ctx, input }) => createCustomFieldCategoryService(ctx.prisma).byId(input.id)),

  update: manageCustomFieldsProcedure
    .input(UpdateCustomFieldCategorySchema)
    .mutation(({ ctx, input }) =>
      createCustomFieldCategoryService(ctx.prisma).update(ctx.session.user, input),
    ),

  delete: manageCustomFieldsProcedure
    .input(DeleteCustomFieldCategorySchema)
    .mutation(({ ctx, input }) =>
      createCustomFieldCategoryService(ctx.prisma).delete(ctx.session.user, input.id),
    ),

  updateOrder: manageCustomFieldsProcedure
    .input(UpdateCustomFieldCategoryOrderSchema)
    .mutation(({ ctx, input }) =>
      createCustomFieldCategoryService(ctx.prisma).reorder(ctx.session.user, input),
    ),
})
