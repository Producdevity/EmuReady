import {
  TemplateOutputSchema,
  ApplyTemplateOutputSchema,
} from '@/features/emulators/custom-field-templates/shared/template-output.schemas'
import {
  CreateCustomFieldTemplateSchema,
  UpdateCustomFieldTemplateSchema,
  GetCustomFieldTemplateByIdSchema,
  DeleteCustomFieldTemplateSchema,
  ApplyCustomFieldTemplateSchema,
} from '@/features/emulators/custom-field-templates/shared/template.schemas'
import { MutationSuccessSchema } from '@/schemas/common'
import { createTRPCRouter, adminProcedure, superAdminProcedure } from '@/server/api/trpc'
import { createActorFromSession } from '@/server/auth/actor'
import { createCustomFieldTemplateService } from './template.service'

export const customFieldTemplateRouter = createTRPCRouter({
  get: adminProcedure
    .output(TemplateOutputSchema.array())
    .query(({ ctx }) =>
      createCustomFieldTemplateService(ctx.prisma).list(createActorFromSession(ctx.session)),
    ),
  byId: adminProcedure
    .input(GetCustomFieldTemplateByIdSchema)
    .output(TemplateOutputSchema)
    .query(({ ctx, input }) =>
      createCustomFieldTemplateService(ctx.prisma).get(
        createActorFromSession(ctx.session),
        input.id,
      ),
    ),
  create: superAdminProcedure
    .input(CreateCustomFieldTemplateSchema)
    .output(MutationSuccessSchema)
    .mutation(({ ctx, input }) =>
      createCustomFieldTemplateService(ctx.prisma).create(
        createActorFromSession(ctx.session),
        input,
      ),
    ),
  update: superAdminProcedure
    .input(UpdateCustomFieldTemplateSchema)
    .output(MutationSuccessSchema)
    .mutation(({ ctx, input }) =>
      createCustomFieldTemplateService(ctx.prisma).update(
        createActorFromSession(ctx.session),
        input,
      ),
    ),
  delete: superAdminProcedure
    .input(DeleteCustomFieldTemplateSchema)
    .output(MutationSuccessSchema)
    .mutation(({ ctx, input }) =>
      createCustomFieldTemplateService(ctx.prisma).delete(
        createActorFromSession(ctx.session),
        input.id,
      ),
    ),
  duplicate: superAdminProcedure
    .input(GetCustomFieldTemplateByIdSchema)
    .output(MutationSuccessSchema)
    .mutation(({ ctx, input }) =>
      createCustomFieldTemplateService(ctx.prisma).duplicate(
        createActorFromSession(ctx.session),
        input.id,
      ),
    ),
  applyToEmulator: superAdminProcedure
    .input(ApplyCustomFieldTemplateSchema)
    .output(ApplyTemplateOutputSchema)
    .mutation(({ ctx, input }) =>
      createCustomFieldTemplateService(ctx.prisma).apply(
        createActorFromSession(ctx.session),
        input,
      ),
    ),
})
