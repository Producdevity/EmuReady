import { z } from 'zod'

export const GetCustomFieldDefinitionsByEmulatorSchema = z.object({
  emulatorId: z.string().uuid(),
})
