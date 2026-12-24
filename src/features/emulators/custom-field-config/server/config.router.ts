import {
  SaveCustomFieldConfigSchema,
  CustomFieldConfigSnapshotSchema,
  GetCustomFieldConfigSchema,
} from '@/features/emulators/custom-field-config/shared/config.schemas'
import { createTRPCRouter, permissionProcedure } from '@/server/api/trpc'
import { createActorFromSession } from '@/server/auth/actor'
import { PERMISSIONS } from '@/utils/permission-system'
import { createCustomFieldConfigService } from './config.service'

const manageCustomFieldsProcedure = permissionProcedure(PERMISSIONS.MANAGE_CUSTOM_FIELDS)

export const customFieldConfigRouter = createTRPCRouter({
  get: manageCustomFieldsProcedure
    .input(GetCustomFieldConfigSchema)
    .output(CustomFieldConfigSnapshotSchema)
    .query(({ ctx, input }) =>
      createCustomFieldConfigService(ctx.prisma).get(
        createActorFromSession(ctx.session),
        input.emulatorId,
      ),
    ),
  save: manageCustomFieldsProcedure
    .input(SaveCustomFieldConfigSchema)
    .output(CustomFieldConfigSnapshotSchema)
    .mutation(({ ctx, input }) =>
      createCustomFieldConfigService(ctx.prisma).save(createActorFromSession(ctx.session), input),
    ),
})
