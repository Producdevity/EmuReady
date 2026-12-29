import * as z from 'zod'

function validEntries<TEntry>(entry: z.ZodType<TEntry>) {
  return z
    .array(entry.nullable().catch(null))
    .transform((entries) => entries.filter((item) => item !== null))
}

const SteamAppSchema = z.object({ appid: z.number(), name: z.string().min(1) })

export const SteamAppPageSchema = z.object({
  response: z.object({
    apps: validEntries(SteamAppSchema),
    have_more_results: z.boolean().optional(),
    last_appid: z.number().optional(),
  }),
})

export type SteamAppEntry = z.output<typeof SteamAppSchema>

const SwitchGameSchema = z.object({
  program_id: z.string().min(1),
  name: z.string().min(1),
  title_normalized: z.string(),
})

export const SwitchGamesSchema = validEntries(SwitchGameSchema)

export type SwitchGameEntry = z.output<typeof SwitchGameSchema>

export const ThreeDsByTitleIdSchema = z.record(z.string(), z.unknown())

export const ThreeDsTitleSchema = z.object({
  title_id: z.string().startsWith('00040000'),
  platform_device: z.literal('CTR'),
  product_code: z.string().nullish().catch(null),
  languages: z.array(z.string()).nullish().catch(null),
})

/** Names by region code. An empty name is skipped like a missing one. */
export const ThreeDsNamesSchema = z.record(z.string(), z.string().catch(''))
