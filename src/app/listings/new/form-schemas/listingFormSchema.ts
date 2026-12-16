import { z } from 'zod'
import { CreateListingSchema } from '@/schemas/listing'
import { createCustomFieldValuesSchema } from '@/utils/custom-field-validation'

const listingFormSchema = CreateListingSchema.extend({
  gameId: z.string().min(1, 'Game is required'),
  deviceId: z.string().min(1, 'Device is required'),
  emulatorId: z.string().min(1, 'Emulator is required'),
  performanceId: z.coerce
    .number<number>({ error: 'Performance rating is required' })
    .min(1, 'Performance rating is required'),
  customFieldValues: createCustomFieldValuesSchema([]),
})

export default listingFormSchema
