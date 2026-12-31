import * as z from 'zod'
import { type ListingType } from '@/schemas/common'
import { type ReportDraft } from './report-draft.schemas'

export const LINK_IDS = ['gameId', 'deviceId', 'cpuId', 'gpuId', 'emulatorId'] as const

export type LinkId = (typeof LINK_IDS)[number]

export const LINK_IDS_BY_KIND: Record<ListingType, readonly LinkId[]> = {
  handheld: ['gameId', 'deviceId', 'emulatorId'],
  pc: ['gameId', 'cpuId', 'gpuId', 'emulatorId'],
}

/** Android apps pass a link through a shared 1 MB buffer, with 2 bytes per character. */
export const MAX_LINK_CONFIG_LENGTH = 128 * 1024

export type LinkSearch = Pick<URLSearchParams, 'get'>

export function getRequestedId(search: LinkSearch, name: LinkId): string | null {
  return search.get(name)?.trim().toLowerCase() || null
}

export function getValidId(search: LinkSearch, name: LinkId): string | null {
  return z.uuid().safeParse(getRequestedId(search, name)).data ?? null
}

export function getIdsKey(search: LinkSearch): string | null {
  const ids = LINK_IDS.map((name) => getRequestedId(search, name) ?? '')
  return ids.some(Boolean) ? ids.join('|') : null
}

export function namesOtherParts(
  search: LinkSearch,
  reportType: ListingType,
  draft: ReportDraft,
): boolean {
  return LINK_IDS_BY_KIND[reportType].some((name) => {
    const requested = getRequestedId(search, name)
    return requested !== null && requested !== draft.values[name]
  })
}

export function decodeLinkConfig(encoded: string): string {
  if (encoded.length > MAX_LINK_CONFIG_LENGTH) {
    throw new Error('The settings in the link are too large.')
  }
  const text = decodeBase64Url(encoded)
  if (!text?.trim()) throw new Error('The settings in the link could not be read.')
  return text
}

function decodeBase64Url(encoded: string): string | null {
  try {
    const binary = atob(encoded.replaceAll('-', '+').replaceAll('_', '/'))
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0))
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return null
  }
}
