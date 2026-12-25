import { type RouterOutput } from '@/types/trpc'
import { formatCountLabel } from '@/utils/text'

type SteamResult = RouterOutput['titleIdTools']['batchSteamAppIds']['results'][number]

export const MAX_STEAM_IDS = 1000
export const SAMPLE_STEAM_IDS = ['220', '500', '550', '730', '440', '570', '10', '70', '80', '240']

const MATCH_LABELS: Record<string, string> = {
  metadata: 'matched by Steam ID',
  exact: 'matched by exact name',
  normalized: 'matched by similar name',
}

/** Splits at new lines, commas and semicolons. Anything that is not a number is left out. */
export function readSteamIds(text: string) {
  const entries = text
    .split(/[\n,;]+/)
    .map((entry) => entry.trim())
    .filter(Boolean)
  const ids = entries.filter((entry) => /^\d+$/.test(entry))
  return { ids, ignoredCount: entries.length - ids.length }
}

interface SteamRow {
  steamId: string
  /** Null when no game was found. */
  gameId: string | null
  title: string | null
  /** How the game was found and how many reports it has. The short answer leaves this out. */
  facts: string[]
  rating: { label: string; rank: number } | null
}

const isFullResult = (
  result: SteamResult,
): result is Extract<SteamResult, { steamAppId: string }> => 'steamAppId' in result

export function toSteamRow(result: SteamResult): SteamRow {
  if (!isFullResult(result)) {
    return {
      steamId: result.steam_app_id,
      gameId: result.game_id,
      title: result.title,
      facts: [],
      rating: result.performance,
    }
  }
  const { game } = result
  return {
    steamId: result.steamAppId,
    gameId: game?.id ?? null,
    title: game?.title ?? null,
    facts: game
      ? [
          ...(MATCH_LABELS[result.matchStrategy] ? [MATCH_LABELS[result.matchStrategy]] : []),
          formatCountLabel('Handheld Report', game._count.listings),
        ]
      : [],
    rating: game?.listings[0]?.performance ?? null,
  }
}

export function toSteamText(rows: readonly SteamRow[]) {
  return rows
    .map((row) =>
      row.gameId
        ? `${row.steamId}: ${[row.title, ...row.facts, row.rating?.label].filter(Boolean).join(', ')}`
        : `${row.steamId}: not found`,
    )
    .join('\n')
}
