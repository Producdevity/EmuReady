import * as z from 'zod'
import { type EmulatorConfigType } from '@/shared/emulator-config/formats'

const CONFIG_TYPES = [
  'azahar',
  'eden',
  'gamenative',
] as const satisfies readonly EmulatorConfigType[]

export const LaunchConfigSchema = z.object({ content: z.string() })

export const ReportConfigFileSchema = z.object({
  type: z.enum(CONFIG_TYPES),
  filename: z.string(),
  content: z.string(),
  listing: z.object({
    id: z.uuid(),
    game: z.string(),
    system: z.string(),
    emulator: z.string(),
  }),
})
