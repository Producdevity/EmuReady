import { CUSTOM_FIELD_FORM_ORDER } from '@/features/emulators/custom-field-definitions/server/persistence/definition.prisma'
import { GetCustomFieldDefinitionsByEmulatorSchema } from '@/schemas/customFieldDefinition'
import { createMobileTRPCRouter, mobilePublicProcedure } from '@/server/api/mobileContext'

export const mobileCustomFieldDefinitionsRouter = createMobileTRPCRouter({
  /**
   * Get custom field definitions by emulator (for mobile listing creation)
   */
  getByEmulator: mobilePublicProcedure
    .input(GetCustomFieldDefinitionsByEmulatorSchema)
    .query(async ({ ctx, input }) => {
      return ctx.prisma.customFieldDefinition.findMany({
        where: { emulatorId: input.emulatorId },
        orderBy: CUSTOM_FIELD_FORM_ORDER,
        include: {
          emulator: {
            select: { id: true, name: true },
          },
          category: true,
        },
      })
    }),
})
