import { MutationSuccessSchema } from '@/schemas/common'
import { GetCustomFieldDefinitionsByEmulatorSchema } from '@/schemas/customFieldDefinition'
import { createTRPCRouter, permissionProcedure, protectedProcedure } from '@/server/api/trpc'
import { createActorFromSession } from '@/server/auth/actor'
import { PERMISSIONS } from '@/utils/permission-system'
import { type PrismaClient } from '@orm/client'
import { CustomFieldDefinitionRepository } from './definition.repository'
import { CustomFieldDefinitionService } from './definition.service'
import {
  CreateCustomFieldSchema,
  CustomFieldOutputSchema,
  DeleteCustomFieldSchema,
  ReorderCustomFieldsSchema,
  UpdateCustomFieldSchema,
} from '../shared/definition.schemas'

const manageCustomFieldsProcedure = permissionProcedure(PERMISSIONS.MANAGE_CUSTOM_FIELDS)

function createService(prisma: PrismaClient) {
  return new CustomFieldDefinitionService(new CustomFieldDefinitionRepository(prisma))
}

export const customFieldDefinitionRouter = createTRPCRouter({
  getByEmulator: protectedProcedure
    .input(GetCustomFieldDefinitionsByEmulatorSchema)
    .output(CustomFieldOutputSchema.array())
    .query(({ ctx, input }) => createService(ctx.prisma).listByEmulator(input.emulatorId)),
  create: manageCustomFieldsProcedure
    .input(CreateCustomFieldSchema)
    .output(MutationSuccessSchema)
    .mutation(({ ctx, input }) =>
      createService(ctx.prisma).create(createActorFromSession(ctx.session), input),
    ),
  update: manageCustomFieldsProcedure
    .input(UpdateCustomFieldSchema)
    .output(MutationSuccessSchema)
    .mutation(({ ctx, input }) =>
      createService(ctx.prisma).update(createActorFromSession(ctx.session), input),
    ),
  delete: manageCustomFieldsProcedure
    .input(DeleteCustomFieldSchema)
    .output(MutationSuccessSchema)
    .mutation(({ ctx, input }) =>
      createService(ctx.prisma).delete(createActorFromSession(ctx.session), input.id),
    ),
  reorder: manageCustomFieldsProcedure
    .input(ReorderCustomFieldsSchema)
    .output(MutationSuccessSchema)
    .mutation(({ ctx, input }) =>
      createService(ctx.prisma).reorder(createActorFromSession(ctx.session), input),
    ),
})
