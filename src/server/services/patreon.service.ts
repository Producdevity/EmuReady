import { z } from 'zod'
import { logger } from '@/lib/logger'
import http from '@/rest/http'
import type { Prisma } from '@orm/client'

const TokenResponseSchema = z.object({ access_token: z.string() })

const TokenErrorSchema = z.object({
  error: z.string().optional(),
  error_description: z.string().optional(),
})

const CampaignsResponseSchema = z.object({ data: z.array(z.object({ id: z.string() })) })

const InputJsonValueSchema: z.ZodType<Prisma.InputJsonValue> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.array(z.union([InputJsonValueSchema, z.null()])),
    z.record(z.string(), z.union([InputJsonValueSchema, z.null()])),
  ]),
)

const PatreonIdentitySchema = z.object({
  data: z
    .object({
      id: z.string(),
      attributes: z.object({ email: z.string().nullish() }).optional(),
    })
    .optional(),
  included: z.array(z.unknown()).optional(),
})

export type PatreonIdentity = z.output<typeof PatreonIdentitySchema>

const CentsSchema = z
  .union([z.number(), z.string()])
  .nullish()
  .transform((value) => {
    const cents = Number(value ?? 0)
    return Number.isFinite(cents) ? cents : 0
  })

const PatreonMemberSchema = z.object({
  type: z.literal('member'),
  attributes: z
    .object({
      lifetime_support_cents: CentsSchema,
      patron_status: z.string().nullish(),
    })
    .optional(),
  relationships: z
    .object({
      campaign: z.object({ data: z.object({ id: z.string() }).nullish() }).optional(),
    })
    .optional(),
})

export class PatreonError extends Error {
  status: number
  code?: string
  constructor(status: number, code?: string, message?: string) {
    super(message ?? `Patreon error ${status}${code ? ` (${code})` : ''}`)
    this.status = status
    this.code = code
  }
}

// Cached campaign id discovered via creator token (server-side only)
let cachedCampaignId: string | null | undefined
let discoverPromise: Promise<string | null> | null = null

export async function getPatreonCampaignId(): Promise<string | null> {
  // 1) Explicit env wins
  const explicit = process.env.PATREON_CAMPAIGN_ID
  if (explicit && explicit.trim()) return explicit.trim()

  // 2) Cached discovery
  if (typeof cachedCampaignId !== 'undefined') return cachedCampaignId

  // 3) In-flight discovery
  if (discoverPromise) return discoverPromise

  const creatorToken = process.env.PATREON_CREATOR_TOKEN
  if (!creatorToken) {
    cachedCampaignId = null
    return null
  }

  discoverPromise = (async () => {
    try {
      const url =
        'https://www.patreon.com/api/oauth2/v2/campaigns?fields%5Bcampaign%5D=id%2Ccreation_name%2Cvanity'
      const res = await http.get(url, {
        headers: { Authorization: `Bearer ${creatorToken}` },
        validateStatus: () => true,
      })
      if (res.status < 200 || res.status >= 300) {
        logger.error('[patreon] Campaign discovery failed', {
          status: res.status,
          statusText: res.statusText,
          data: res.data,
        })
        cachedCampaignId = null
        return null
      }
      const parsed = CampaignsResponseSchema.safeParse(res.data)
      const first = parsed.success ? parsed.data.data[0] : undefined
      if (!first) {
        logger.error('[patreon] No campaigns found for creator token')
        cachedCampaignId = null
        return null
      }
      logger.info('[patreon] Successfully discovered campaign', { campaignId: first.id })
      cachedCampaignId = first.id
      return first.id
    } catch (err) {
      logger.error('[patreon] Campaign discovery exception', err)
      cachedCampaignId = null
      return null
    } finally {
      discoverPromise = null
    }
  })()

  return discoverPromise
}

export async function patreonExchangeCode(code: string, redirectUri: string) {
  const clientId = process.env.PATREON_CLIENT_ID
  const clientSecret = process.env.PATREON_CLIENT_SECRET
  if (!clientId || !clientSecret) throw new Error('Patreon client env missing')
  const form = new URLSearchParams()
  form.set('grant_type', 'authorization_code')
  form.set('code', code)
  form.set('client_id', clientId)
  form.set('client_secret', clientSecret)
  form.set('redirect_uri', redirectUri)
  const url = 'https://www.patreon.com/api/oauth2/token'

  const postOnce = async () =>
    http.post<unknown>(url, form.toString(), {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      // Patreon can be slow; keep default axios timeout from http client
      validateStatus: () => true,
    })

  // Minimal retry for transient 429s
  let res = await postOnce()
  if (res.status === 429) {
    await new Promise((r) => setTimeout(r, 400))
    res = await postOnce()
  }
  if (res.status < 200 || res.status >= 300) {
    const body = TokenErrorSchema.safeParse(res.data)
    throw new PatreonError(
      res.status,
      body.data?.error,
      body.data?.error_description || `Patreon token error ${res.status}`,
    )
  }
  const token = TokenResponseSchema.safeParse(res.data)
  if (!token.success) throw new PatreonError(res.status, 'invalid_response')
  return token.data
}

export async function patreonFetchIdentity(accessToken: string) {
  const url =
    'https://www.patreon.com/api/oauth2/v2/identity?include=memberships,memberships.campaign' +
    '&fields%5Bmember%5D=last_charge_status%2Clifetime_support_cents%2Clast_charge_date%2Cpatron_status'
  const res = await http.get(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    validateStatus: () => true,
  })
  if (res.status < 200 || res.status >= 300) {
    throw new PatreonError(res.status, undefined, `Patreon identity error ${res.status}`)
  }
  const raw = InputJsonValueSchema.safeParse(res.data)
  const identity = PatreonIdentitySchema.safeParse(res.data)
  if (!raw.success || !identity.success) throw new PatreonError(res.status, 'invalid_response')
  return { identity: identity.data, raw: raw.data }
}

interface PatreonMembership {
  lifetimeCents: number
  patronStatus: string | undefined
  campaignId: string | undefined
}

function extractMembers(identity: PatreonIdentity): PatreonMembership[] {
  return (identity.included ?? []).flatMap((item) => {
    const member = PatreonMemberSchema.safeParse(item)
    if (!member.success) return []
    return [
      {
        lifetimeCents: member.data.attributes?.lifetime_support_cents ?? 0,
        patronStatus: member.data.attributes?.patron_status ?? undefined,
        campaignId: member.data.relationships?.campaign?.data?.id,
      },
    ]
  })
}

export function hasPaidOnceForCampaign(identity: PatreonIdentity, campaignId: string): boolean {
  return extractMembers(identity).some((m) => m.campaignId === campaignId && m.lifetimeCents > 0)
}

export function hasActivePledgeForCampaign(identity: PatreonIdentity, campaignId: string): boolean {
  return extractMembers(identity).some(
    (m) => m.campaignId === campaignId && m.patronStatus === 'active_patron',
  )
}
