import { z } from 'zod'
import { MobileDeviceSummarySchema } from '@/schemas/device'

const MAX_REPORTED_LENGTH = 100

/** What a device says about itself, such as Android's Build.MANUFACTURER and Build.MODEL. */
export const RecognizeDeviceSchema = z.object({
  manufacturer: z.string().trim().max(MAX_REPORTED_LENGTH),
  model: z.string().trim().min(1).max(MAX_REPORTED_LENGTH),
})
export type RecognizeDeviceInput = z.output<typeof RecognizeDeviceSchema>

export const RecognizedDevicesSchema = z.object({
  isCertain: z.boolean().describe('Whether the first device is certainly the one asked for'),
  devices: z
    .array(MobileDeviceSummarySchema)
    .describe('Devices it can be, the one with the most reports first. Empty when it is unknown'),
})
export type RecognizedDevices = z.output<typeof RecognizedDevicesSchema>
