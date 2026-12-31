import * as z from 'zod'
import storageKeys from '@/data/storageKeys'
import { type ReportDraft } from './report-draft.schemas'
import { getIdsKey, type LinkSearch } from './report-link'

const KeptConfigSchema = z.object({
  ids: z.string().nullable(),
  config: z.string(),
  openedAt: z.number(),
})
type KeptConfig = z.infer<typeof KeptConfigSchema>

function getAddressConfig(): string | null {
  return new URLSearchParams(window.location.hash.slice(1)).get('config')
}

/** Signing in sends the whole address to Clerk, so the configuration must not stay in it. */
export function moveConfigOutOfAddress(): boolean {
  const config = getAddressConfig()
  if (config === null) return false

  const { pathname, search } = window.location
  const ids = getIdsKey(new URLSearchParams(search))
  if (keepConfig({ ids, config, openedAt: Date.now() })) {
    window.history.replaceState(null, '', `${pathname}${search}`)
  }
  return true
}

export function readLinkConfig(search: LinkSearch): string | null {
  return getAddressConfig() ?? readKeptConfig(search)?.config ?? null
}

export function forgetLinkConfig(): void {
  window.sessionStorage.removeItem(storageKeys.newListing.linkConfig)
}

export function getLinkKey(search: LinkSearch): string | null {
  const kept = readKeptConfig(search)
  return kept ? `${kept.ids}@${kept.openedAt}` : getIdsKey(search)
}

export function isDraftOfLink(search: LinkSearch, draft: ReportDraft): boolean {
  if (!draft.linkKey || getAddressConfig() !== null) return false
  return draft.linkKey === getLinkKey(search)
}

function keepConfig(kept: KeptConfig): boolean {
  try {
    window.sessionStorage.setItem(storageKeys.newListing.linkConfig, JSON.stringify(kept))
    return true
  } catch {
    return false
  }
}

function readKeptConfig(search: LinkSearch): KeptConfig | null {
  try {
    const stored = window.sessionStorage.getItem(storageKeys.newListing.linkConfig)
    const kept = stored === null ? null : KeptConfigSchema.parse(JSON.parse(stored))
    return kept?.ids === getIdsKey(search) ? kept : null
  } catch {
    return null
  }
}
