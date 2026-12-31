import * as z from 'zod'
import storageKeys from '@/data/storageKeys'
import { type ListingType } from '@/schemas/common'
import { type ReportDraft } from './report-draft.schemas'

export const LINK_IDS = ['gameId', 'deviceId', 'cpuId', 'gpuId', 'emulatorId'] as const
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

const KeptLinkSchema = z.object({
  ids: z.string(),
  config: z.string().nullable(),
  /** Time of the draft that was saved from this link. */
  draftSavedAt: z.number().nullable(),
})
type KeptLink = z.infer<typeof KeptLinkSchema>

/** Used when the browser blocks storage. */
let linkInMemory: KeptLink | null = null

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
  keepLink({
    ids: getIdsKey(new URLSearchParams(search)),
    // One character over the limit is enough to refuse it later.
    config: config.slice(0, MAX_LINK_CONFIG_LENGTH + 1),
    draftSavedAt: null,
  })
  window.history.replaceState(null, '', `${pathname}${search}`)
  return true
}

export function readLinkConfig(search: LinkSearch): string | null {
  return getAddressConfig() ?? readLink(search)?.config ?? null
}

/** Whether a reload goes on with the draft instead of starting with the link. */
export function continuesDraft(search: LinkSearch, draft: ReportDraft): boolean {
  return getAddressConfig() === null && readLink(search)?.draftSavedAt === draft.savedAt.getTime()
}

export function setDraftOfLink(draft: ReportDraft): void {
  const search = new URLSearchParams(window.location.search)
  const link = readLink(search)
  if (!link && !LINK_IDS.some((name) => getRequestedId(search, name))) return
  keepLink({
    ids: getIdsKey(search),
    config: link?.config ?? null,
    draftSavedAt: draft.savedAt.getTime(),
  })
}

function keepLink(link: KeptLink): void {
  forgetLink()
  try {
    window.sessionStorage.setItem(storageKeys.newListing.link, JSON.stringify(link))
  } catch {
    linkInMemory = link
  }
}

function readLink(search: LinkSearch): KeptLink | null {
  const link = linkInMemory ?? readStoredLink()
  return link?.ids === getIdsKey(search) ? link : null
}

function readStoredLink(): KeptLink | null {
  try {
    const stored = window.sessionStorage.getItem(storageKeys.newListing.link)
    return stored === null ? null : (KeptLinkSchema.safeParse(JSON.parse(stored)).data ?? null)
  } catch {
    return null
  }
}

export function forgetLink(): void {
  linkInMemory = null
  try {
    window.sessionStorage.removeItem(storageKeys.newListing.link)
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
