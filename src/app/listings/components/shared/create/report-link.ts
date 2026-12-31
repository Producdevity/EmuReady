import * as z from 'zod'
import storageKeys from '@/data/storageKeys'
import { type ListingType } from '@/schemas/common'
import { type ReportDraft } from './report-draft.schemas'

const LINK_IDS = ['gameId', 'deviceId', 'cpuId', 'gpuId', 'emulatorId'] as const
const CONFIG_PARAM = 'config'

export type LinkId = (typeof LINK_IDS)[number]

export const LINK_IDS_BY_KIND: Record<ListingType, readonly LinkId[]> = {
  handheld: ['gameId', 'deviceId', 'emulatorId'],
  pc: ['gameId', 'cpuId', 'gpuId', 'emulatorId'],
}

/**
 * Android hands a link to the browser through a buffer of 1 MB that the whole app shares, with up
 * to 2 bytes per character. This takes a quarter of it and holds a file of 96 KB.
 */
export const MAX_LINK_CONFIG_LENGTH = 128 * 1024

const KeptConfigSchema = z.object({ ids: z.string(), config: z.string() })
type KeptConfig = z.infer<typeof KeptConfigSchema>

/** Used when the browser blocks storage. */
let configInMemory: KeptConfig | null = null

type LinkSearch = Pick<URLSearchParams, 'get'>

/** The ID as the link has it, which can be anything. */
export function getRequestedId(search: LinkSearch, name: LinkId): string | null {
  return search.get(name)?.trim().toLowerCase() || null
}

export function getValidId(search: LinkSearch, name: LinkId): string | null {
  return z.uuid().safeParse(getRequestedId(search, name)).data ?? null
}

export function asksForOtherReport(
  search: LinkSearch,
  config: string | null,
  reportType: ListingType,
  draft: ReportDraft,
): boolean {
  if (config !== null) return true
  return LINK_IDS_BY_KIND[reportType].some((name) => {
    const requested = getRequestedId(search, name)
    return requested !== null && requested !== draft.values[name]
  })
}

function getIdsKey(search: LinkSearch): string {
  return LINK_IDS.map((name) => getRequestedId(search, name) ?? '').join('|')
}

function getAddressConfig(): string | null {
  return new URLSearchParams(window.location.hash.slice(1)).get(CONFIG_PARAM)
}

/**
 * Moves the configuration from the address to this tab, where it outlives signing in. Clerk would
 * send the whole address to its server. Returns whether the address had one.
 */
export function keepLinkConfig(): boolean {
  const config = getAddressConfig()
  if (config === null) return false

  const { pathname, search } = window.location
  const kept: KeptConfig = {
    ids: getIdsKey(new URLSearchParams(search)),
    // One character over the limit is enough to refuse it later.
    config: config.slice(0, MAX_LINK_CONFIG_LENGTH + 1),
  }
  forgetLinkConfig()
  try {
    window.sessionStorage.setItem(storageKeys.newListing.linkConfig, JSON.stringify(kept))
  } catch {
    configInMemory = kept
  }
  window.history.replaceState(null, '', `${pathname}${search}`)
  return true
}

export function readLinkConfig(search: LinkSearch): string | null {
  const config = getAddressConfig()
  if (config !== null) return config

  const kept = configInMemory ?? readStoredConfig()
  return kept?.ids === getIdsKey(search) ? kept.config : null
}

function readStoredConfig(): KeptConfig | null {
  try {
    const stored = window.sessionStorage.getItem(storageKeys.newListing.linkConfig)
    return stored === null ? null : (KeptConfigSchema.safeParse(JSON.parse(stored)).data ?? null)
  } catch {
    return null
  }
}

export function forgetLinkConfig(): void {
  configInMemory = null
  try {
    window.sessionStorage.removeItem(storageKeys.newListing.linkConfig)
  } catch {
    // Without storage nothing was stored.
  }
}

/** Reads base64url of UTF-8 text, with or without padding. */
export function decodeLinkConfig(encoded: string): string {
  if (encoded.length > MAX_LINK_CONFIG_LENGTH) {
    throw new Error('The settings in the link are too large.')
  }
  try {
    const binary = atob(encoded.replaceAll('-', '+').replaceAll('_', '/'))
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0))
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    if (text.trim() !== '') return text
  } catch {
    // Broken base64 and broken UTF-8 get the same message.
  }
  throw new Error('The settings in the link could not be read.')
}
