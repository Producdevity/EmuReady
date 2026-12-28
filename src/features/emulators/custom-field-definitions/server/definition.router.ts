import {
  CreateCustomFieldSchema,
  CustomFieldOutputSchema,
  DeleteCustomFieldSchema,
  ReorderCustomFieldsSchema,
  UpdateCustomFieldSchema,
} from '@/features/emulators/custom-field-definitions/shared/definition.schemas'
import { MutationSuccessSchema } from '@/schemas/common'
import { GetCustomFieldDefinitionsByEmulatorSchema } from '@/schemas/customFieldDefinition'
import { createTRPCRouter, permissionProcedure, protectedProcedure } from '@/server/api/trpc'
import { createActorFromSession } from '@/server/auth/actor'
import { PERMISSIONS } from '@/utils/permission-system'
import { createCustomFieldDefinitionService } from './definition.service'

const manageCustomFieldsProcedure = permissionProcedure(PERMISSIONS.MANAGE_CUSTOM_FIELDS)

export const customFieldDefinitionRouter = createTRPCRouter({
  getByEmulator: protectedProcedure
    .input(GetCustomFieldDefinitionsByEmulatorSchema)
    .output(CustomFieldOutputSchema.array())
    .query(({ ctx, input }) =>
      createCustomFieldDefinitionService(ctx.prisma).listByEmulator(input.emulatorId),
    ),
  create: manageCustomFieldsProcedure
    .input(CreateCustomFieldSchema)
    .output(MutationSuccessSchema)
    .mutation(({ ctx, input }) =>
      createCustomFieldDefinitionService(ctx.prisma).create(
        createActorFromSession(ctx.session),
        input,
      ),
    ),
  update: manageCustomFieldsProcedure
    .input(UpdateCustomFieldSchema)
    .output(MutationSuccessSchema)
    .mutation(({ ctx, input }) =>
      createCustomFieldDefinitionService(ctx.prisma).update(
        createActorFromSession(ctx.session),
        input,
      ),
    ),
  delete: manageCustomFieldsProcedure
    .input(DeleteCustomFieldSchema)
    .output(MutationSuccessSchema)
    .mutation(({ ctx, input }) =>
      createCustomFieldDefinitionService(ctx.prisma).delete(
        createActorFromSession(ctx.session),
        input.id,
      ),
    ),
  reorder: manageCustomFieldsProcedure
    .input(ReorderCustomFieldsSchema)
    .output(MutationSuccessSchema)
    .mutation(({ ctx, input }) =>
      createCustomFieldDefinitionService(ctx.prisma).reorder(
        createActorFromSession(ctx.session),
        input,
      ),
    ),
})
