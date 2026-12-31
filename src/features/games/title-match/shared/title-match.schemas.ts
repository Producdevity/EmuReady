import * as z from 'zod'
import { MAX_GAME_TITLE_LENGTH } from '@/schemas/game'

export const MAX_MATCH_TITLES = 100
export const MAX_TITLE_CANDIDATES = 10

export const MatchTitlesSchema = z.object({
  entries: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(MAX_GAME_TITLE_LENGTH),
        systemId: z.uuid(),
      }),
    )
    .min(1)
    .max(MAX_MATCH_TITLES)
    .describe(`Up to ${MAX_MATCH_TITLES} titles`),
})
export type TitleEntry = z.output<typeof MatchTitlesSchema>['entries'][number]

const TitleCandidateSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  handheldReportCount: z
    .number()
    .int()
    .nonnegative()
    .describe('Approved Handheld Reports, without those of banned authors'),
})
export type TitleCandidate = z.output<typeof TitleCandidateSchema>

export const TitleMatchesSchema = z.object({
  matches: z
    .array(
      z.object({
        candidates: z
          .array(TitleCandidateSchema)
          .max(MAX_TITLE_CANDIDATES)
          .describe('Games that may have this title, the most similar first'),
      }),
    )
    .describe('One per entry, in request order'),
})
export type TitleMatches = z.output<typeof TitleMatchesSchema>
