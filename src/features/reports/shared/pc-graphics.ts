import * as z from 'zod'

export const INTEGRATED_GRAPHICS_ID = 'integrated'

export const GpuFilterIdSchema = z.union([z.uuid(), z.literal(INTEGRATED_GRAPHICS_ID)])
