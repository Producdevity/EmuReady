import Fuse from 'fuse.js'
import { titleKeys } from '@/features/games/title-match/server/title-likeness'
import { foldTitle, splitWords } from '@/features/games/title-match/server/title-words'
import { logger } from '@/lib/logger'
import {
  ThreeDsNamesSchema,
  ThreeDsTitleSchema,
  ThreeDsByTitleIdSchema,
} from '@/schemas/titleSources'
import { ms } from '@/utils/time'
import type { IFuseOptions } from 'fuse.js'

interface ThreeDsTitle {
  titleId: string
  name: string
  normalizedTitle: string
  region: string
  productCode: string | null
  searchNames: string[]
  keys: string[]
}

export interface ThreeDsGameSearchResult {
  titleId: string
  name: string
  normalizedTitle: string
  score: number
  region: string
  productCode: string | null
}

interface ThreeDsCatalog {
  size: number
  byKey: ReadonlyMap<string, readonly ThreeDsTitle[]>
  fuse: Fuse<ThreeDsTitle>
  loadedAt: Date
}

interface ThreeDsCatalogState {
  catalog: ThreeDsCatalog | null
  load: Promise<void> | null
  retry: NodeJS.Timeout | null
}

declare global {
  var threeDsCatalogState: ThreeDsCatalogState | undefined
}

// Next.js can load this module once for the startup code and again for the routes.
const state = (globalThis.threeDsCatalogState ??= { catalog: null, load: null, retry: null })

const TITLES_URL = 'https://dantheman827.github.io/nus-info/titles.json'
const TITLE_NAMES_URL = 'https://dantheman827.github.io/nus-info/title-names.json'
const FETCH_OPTIONS = { headers: { 'User-Agent': 'EmuReady-3DSLookup/1.0' } }
const FETCH_TIMEOUT_MS = ms.seconds(30)
const RETRY_AFTER_MS = ms.minutes(5)

const SHORTEST_SEARCH = 2
const SAME_TITLE_SCORE = 100
/** Released apps start a game without asking from a score of 70. */
const HIGHEST_CHOICE_SCORE = 69
const LEAST_CHOICE_SCORE = 40

const REGION_PRIORITY = 'US GB CA MX AU NZ EU FR DE ES IT NL PT SE NO DK FI JP HK TW KR'.split(' ')

/** The eShop gave these the same kind of ID as games. */
const NOT_A_GAME = /\b(?:demo|trailer|preview|e3|data transfer)\b|体験版/i

const FUSE_OPTIONS: IFuseOptions<ThreeDsTitle> = {
  keys: ['searchNames'],
  includeScore: true,
  threshold: 0.4,
  minMatchCharLength: 2,
  ignoreLocation: true,
}

function normalizeTitle(title: string): string {
  return splitWords(foldTitle(title)).join(' ')
}

function regionRank(region: string): number {
  const rank = REGION_PRIORITY.indexOf(region)
  return rank < 0 ? REGION_PRIORITY.length : rank
}

function byRegion(a: ThreeDsTitle, b: ThreeDsTitle): number {
  return regionRank(a.region) - regionRank(b.region) || a.titleId.localeCompare(b.titleId)
}

async function fetchJson(url: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(url, { ...FETCH_OPTIONS, signal })
  if (!response.ok) throw new Error(`${url} answered ${response.status}`)
  return response.json()
}

function readTitle(data: unknown, namesByTitleId: Record<string, unknown>): ThreeDsTitle | null {
  const title = ThreeDsTitleSchema.safeParse(data).data
  const names = title && ThreeDsNamesSchema.safeParse(namesByTitleId[title.title_id]).data
  if (!names) return null

  const named = Object.entries(names)
    .map(([region, name]) => ({ region, name: name.trim() }))
    .filter(({ name }) => normalizeTitle(name) !== '')
    .sort((a, b) => regionRank(a.region) - regionRank(b.region))
  const [preferred] = named
  if (!preferred || named.some(({ name }) => NOT_A_GAME.test(name))) return null

  return {
    titleId: title.title_id,
    name: preferred.name,
    normalizedTitle: normalizeTitle(preferred.name),
    region: preferred.region,
    productCode: title.product_code ?? null,
    searchNames: [...new Set(named.map(({ name }) => normalizeTitle(name)))],
    keys: [...new Set(named.flatMap(({ name }) => titleKeys(name)))],
  }
}

async function fetchCatalog(): Promise<ThreeDsCatalog> {
  const signal = AbortSignal.timeout(FETCH_TIMEOUT_MS)
  const [titleData, nameData] = await Promise.all([
    fetchJson(TITLES_URL, signal),
    fetchJson(TITLE_NAMES_URL, signal),
  ])
  const namesByTitleId = ThreeDsByTitleIdSchema.parse(nameData)
  const titles = Object.values(ThreeDsByTitleIdSchema.parse(titleData))
    .flatMap((title) => readTitle(title, namesByTitleId) ?? [])
    .sort(byRegion)
  if (titles.length === 0) throw new Error('The 3DS title list has no usable titles')

  const byKey = new Map<string, ThreeDsTitle[]>()
  for (const title of titles) {
    for (const key of title.keys) {
      byKey.set(key, [...(byKey.get(key) ?? []), title])
    }
  }
  return {
    size: titles.length,
    byKey,
    fuse: new Fuse(titles, FUSE_OPTIONS),
    loadedAt: new Date(),
  }
}

/** The list has not changed since March 2021, so one load is enough. */
export function loadThreeDsCatalog(): Promise<void> {
  if (state.catalog || state.retry) return Promise.resolve()
  state.load ??= fetchCatalog()
    .then((catalog) => {
      state.catalog = catalog
      logger.info(`[3ds-titles] Loaded ${catalog.size} titles`)
    })
    .catch((error: unknown) => {
      logger.error('[3ds-titles] Failed to load the title list', error)
      state.retry = setTimeout(() => {
        state.retry = null
        void loadThreeDsCatalog()
      }, RETRY_AFTER_MS)
      state.retry.unref()
    })
    .finally(() => {
      state.load = null
    })
  return state.load
}

function loadedCatalog(): ThreeDsCatalog {
  if (state.catalog) return state.catalog
  void loadThreeDsCatalog()
  throw new Error('The 3DS title list is not loaded')
}

function titlesNamed(catalog: ThreeDsCatalog, gameName: string): ThreeDsTitle[] {
  return [...new Set(titleKeys(gameName).flatMap((key) => catalog.byKey.get(key) ?? []))]
}

function resultOf(title: ThreeDsTitle, score: number): ThreeDsGameSearchResult {
  const { titleId, name, normalizedTitle, region, productCode } = title
  return { titleId, name, normalizedTitle, score, region, productCode }
}

/** The titles with this name in the order of their region, or else similar names to choose from. */
export function findThreeDsTitleIdForGameName(
  gameName: string,
  maxResults = 5,
): ThreeDsGameSearchResult[] {
  const catalog = loadedCatalog()
  const searchName = normalizeTitle(gameName)
  if (searchName.length < SHORTEST_SEARCH) return []

  const same = titlesNamed(catalog, gameName)
  if (same.length > 0) {
    return same.slice(0, maxResults).map((title) => resultOf(title, SAME_TITLE_SCORE))
  }
  return catalog.fuse
    .search(searchName, { limit: maxResults })
    .map(({ item, score = 1 }) => resultOf(item, Math.round((1 - score) * HIGHEST_CHOICE_SCORE)))
    .filter(({ score }) => score >= LEAST_CHOICE_SCORE)
}

/** Each region has its own ID, so a name that several titles share has no best match. */
export function getBestThreeDsTitleIdMatch(gameName: string): ThreeDsGameSearchResult | null {
  const [match, ...others] = titlesNamed(loadedCatalog(), gameName)
  return match && others.length === 0 ? resultOf(match, SAME_TITLE_SCORE) : null
}

export async function getThreeDsGamesStats(): Promise<{
  totalGames: number
  cacheStatus: 'hit' | 'empty'
  lastUpdated?: Date
}> {
  await loadThreeDsCatalog()
  const { catalog } = state
  return catalog
    ? { totalGames: catalog.size, cacheStatus: 'hit', lastUpdated: catalog.loadedAt }
    : { totalGames: 0, cacheStatus: 'empty' }
}
