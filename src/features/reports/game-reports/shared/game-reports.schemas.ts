import { z } from 'zod'
import { PcOs } from '@orm'

export const GAME_REPORTS_PAGE_SIZE = { default: 20, max: 50 } as const

const CURSOR_SEPARATOR = '_'

export function encodeGameReportsCursor(position: GameReportsCursor): string {
  return `${position.createdAt.toISOString()}${CURSOR_SEPARATOR}${position.id}`
}

const GameReportsCursorSchema = z
  .string()
  .max(100)
  .transform((value, ctx): GameReportsCursor => {
    const [createdAtText = '', idText, ...rest] = value.split(CURSOR_SEPARATOR)
    const createdAt = new Date(createdAtText)
    const id = z.string().uuid().safeParse(idText)
    const isCanonicalDate =
      !Number.isNaN(createdAt.getTime()) && createdAt.toISOString() === createdAtText

    if (rest.length > 0 || !isCanonicalDate || !id.success) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Invalid cursor' })
      return z.NEVER
    }
    return { createdAt, id: id.data }
  })

export const GetGameReportsPageSchema = z.object({
  gameId: z.string().uuid(),
  limit: z
    .number()
    .int()
    .min(1)
    .max(GAME_REPORTS_PAGE_SIZE.max)
    .default(GAME_REPORTS_PAGE_SIZE.default),
  cursor: GameReportsCursorSchema.optional(),
})

export const GameReportSchema = z.object({
  id: z.string().uuid(),
  deviceId: z.string().uuid(),
  emulatorId: z.string().uuid(),
  notes: z.string().nullable(),
  createdAt: z.date(),
  upVotes: z.number().int().min(0),
  downVotes: z.number().int().min(0),
  successRate: z.number().min(0).max(1),
  device: z.object({ modelName: z.string(), brand: z.object({ name: z.string() }) }),
  emulator: z.object({ name: z.string() }),
  performance: z.object({ label: z.string(), rank: z.number().int() }),
})

export type GameReportsCursor = Pick<z.output<typeof GameReportSchema>, 'createdAt' | 'id'>

export const GameReportsPageSchema = z.object({
  items: z.array(GameReportSchema),
  nextCursor: z.string().nullable(),
})

const HardwareNameSchema = z.object({
  modelName: z.string(),
  brand: z.object({ name: z.string() }),
})

export const PcGameReportSchema = z.object({
  id: z.string().uuid(),
  cpuId: z.string().uuid(),
  gpuId: z.string().uuid().nullable(),
  emulatorId: z.string().uuid(),
  os: z.nativeEnum(PcOs),
  notes: z.string().nullable(),
  createdAt: z.date(),
  upVotes: z.number().int().min(0),
  downVotes: z.number().int().min(0),
  successRate: z.number().min(0).max(1),
  cpu: HardwareNameSchema,
  gpu: HardwareNameSchema.nullable(),
  emulator: z.object({ name: z.string() }),
  performance: z.object({ label: z.string(), rank: z.number().int() }),
})

export const PcGameReportsPageSchema = z.object({
  items: z.array(PcGameReportSchema),
  nextCursor: z.string().nullable(),
})
