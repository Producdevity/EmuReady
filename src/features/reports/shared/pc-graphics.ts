import * as z from 'zod'

/** Stands for "no graphics card" where a list of graphics card IDs is expected. */
export const INTEGRATED_GRAPHICS_ID = 'integrated'

export const GpuFilterIdSchema = z.union([z.uuid(), z.literal(INTEGRATED_GRAPHICS_ID)])
