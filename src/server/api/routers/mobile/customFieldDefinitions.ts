import { CustomFieldDefinitionRepository } from '@/features/emulators/custom-field-definitions/server/definition.repository'
import {
  GetCustomFieldDefinitionsByEmulatorSchema,
  MobileCustomFieldDefinitionsOutputSchema,
} from '@/schemas/customFieldDefinition'
import { createMobileTRPCRouter, mobilePublicProcedure } from '@/server/api/mobileContext'

export const mobileCustomFieldDefinitionsRouter = createMobileTRPCRouter({
  getByEmulator: mobilePublicProcedure
    .input(GetCustomFieldDefinitionsByEmulatorSchema)
    .output(MobileCustomFieldDefinitionsOutputSchema)
    .query(({ ctx, input }) =>
      new CustomFieldDefinitionRepository(ctx.prisma).listByEmulatorForMobile(input.emulatorId),
    ),
})
