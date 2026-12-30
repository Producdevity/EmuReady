import * as z from 'zod'
import { GameMobileSchema } from '@/schemas/mobile'
import { ApprovalStatus } from '@orm'

const MAX_IGDB_QUERY_LENGTH = 100

const GameStatusSchema = z.object({ id: z.uuid(), status: z.enum(ApprovalStatus) })

export const SearchIgdbGamesSchema = z.object({
  query: z.string().trim().min(1).max(MAX_IGDB_QUERY_LENGTH),
  systemId: z.uuid().optional().describe('Only games of this system'),
})
export type SearchIgdbGamesInput = z.output<typeof SearchIgdbGamesSchema>

const IgdbGameRowSchema = z.object({
  igdbId: z.number().int(),
  title: z.string(),
  year: z.number().int().nullable().describe('The year of the first release on any system'),
  coverUrl: z.string().nullable(),
  system: z.object({ id: z.uuid(), key: z.string().nullable(), name: z.string() }),
  existing: GameStatusSchema.nullable().describe(
    'The game on EmuReady with the same IGDB ID, or else with the same title',
  ),
})
export type IgdbGameRow = z.output<typeof IgdbGameRowSchema>

export const IgdbGameRowsSchema = z.object({
  games: z
    .array(IgdbGameRowSchema)
    .describe('One per game and system, the best match first. Only systems EmuReady has'),
})

export const AddIgdbGameSchema = z.object({
  igdbId: z.number().int().positive(),
  systemId: z.uuid(),
})
export type AddIgdbGameInput = z.output<typeof AddIgdbGameSchema>

export const AddedIgdbGameSchema = z.object({
  game: GameMobileSchema,
  created: z.boolean().describe('False for a game that EmuReady already has'),
})

export const GameSubmissionBalanceSchema = z.object({
  canAdd: z.boolean(),
  buffer: z
    .number()
    .int()
    .describe('How many more games than Compatibility Reports a user can submit'),
  reportsNeeded: z
    .number()
    .int()
    .nonnegative()
    .describe('Compatibility Reports to submit before the user can add a game'),
})

export const AddedGamesSchema = z.object({ games: z.array(GameStatusSchema) })
