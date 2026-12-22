import { type z } from 'zod'
import { env } from '@/lib/env'
import { AppError } from '@/lib/errors'
import { logger } from '@/lib/logger'
import { type LinkPatreonCallbackSchema } from '@/schemas/entitlements'
import { EntitlementsRepository } from '@/server/repositories/entitlements.repository'
import { oauthState } from '@/server/services/oauthState.service'
import {
  getPatreonCampaignId,
  hasActivePledgeForCampaign,
  hasPaidOnceForCampaign,
  PatreonError,
  patreonExchangeCode,
  patreonFetchIdentity,
} from '@/server/services/patreon.service'
import { EntitlementSource, type PrismaClient } from '@orm/client'

const UNAVAILABLE = 'Patreon integration is not currently available. Please contact support.'
const RATE_LIMITED = 'Patreon is rate limiting. Please try again shortly.'
const STATE_TTL_SECONDS = 600

type PatreonAccount = Awaited<ReturnType<typeof patreonFetchIdentity>>

/** Patreon refuses the code exchange unless redirect_uri matches the authorize request. */
function callbackUrl(headers: Headers | undefined) {
  const configured = process.env.PATREON_REDIRECT_URI
  if (configured) return configured
  const proto = headers?.get('x-forwarded-proto') || 'http'
  const host = headers?.get('x-forwarded-host') || headers?.get('host')
  const base = host ? `${proto}://${host}` : env.APP_URL
  return `${base}/auth/patreon/callback`
}

class PatreonLinkService {
  constructor(private readonly entitlements: EntitlementsRepository) {}

  start(userId: string, headers: Headers | undefined) {
    const clientId = process.env.PATREON_CLIENT_ID
    const clientSecret = process.env.PATREON_CLIENT_SECRET
    const creatorToken = process.env.PATREON_CREATOR_TOKEN
    const campaignId = process.env.PATREON_CAMPAIGN_ID

    if (!clientId || !clientSecret) {
      logger.error('[entitlements] Patreon client credentials missing', {
        hasClientId: Boolean(clientId),
        hasClientSecret: Boolean(clientSecret),
      })
      return AppError.internalError(UNAVAILABLE)
    }
    if (!creatorToken && !campaignId) {
      logger.error('[entitlements] Patreon campaign credentials missing', {
        hasCreatorToken: Boolean(creatorToken),
        hasCampaignId: Boolean(campaignId),
      })
      return AppError.internalError(UNAVAILABLE)
    }

    const redirectUri = callbackUrl(headers)
    const query = Object.entries({
      response_type: 'code',
      client_id: clientId,
      redirect_uri: redirectUri,
      scope: 'identity identity[email] identity.memberships',
      state: oauthState.sign(userId, STATE_TTL_SECONDS, redirectUri),
    })
      .map(([name, value]) => `${name}=${encodeURIComponent(value)}`)
      .join('&')
    return { url: `https://www.patreon.com/oauth2/authorize?${query}` }
  }

  async complete(
    userId: string,
    input: z.output<typeof LinkPatreonCallbackSchema>,
    headers: Headers | undefined,
  ) {
    const state = oauthState.verify(input.state)
    if (state.sub !== userId) return AppError.forbidden('State subject mismatch')

    const account = await this.fetchAccount(input.code, state.ru || callbackUrl(headers))
    if (await this.entitlements.hasActiveFromSource(userId, EntitlementSource.PATREON)) {
      await this.saveAccount(userId, account)
      return { ok: true }
    }

    const campaignId = await getPatreonCampaignId()
    if (!campaignId) {
      logger.warn(
        '[entitlements] Campaign id unavailable; refusing grant (check PATREON_CAMPAIGN_ID or PATREON_CREATOR_TOKEN)',
      )
      return {
        ok: false,
        message: 'Patreon verification is not configured. Please try again later.',
      }
    }

    const grantOnActive = process.env.PATREON_GRANT_ON_ACTIVE_PLEDGE === 'true'
    const eligible =
      hasPaidOnceForCampaign(account.identity, campaignId) ||
      (grantOnActive && hasActivePledgeForCampaign(account.identity, campaignId))
    if (!eligible) {
      return {
        ok: false,
        message: grantOnActive
          ? 'No active pledge or paid month found yet'
          : 'No successful paid month found yet',
      }
    }

    await this.entitlements.grant(userId, EntitlementSource.PATREON)
    await this.saveAccount(userId, account)
    await this.recordGrantEvent(userId, account)
    return { ok: true }
  }

  private async fetchAccount(code: string, redirectUri: string): Promise<PatreonAccount> {
    let accessToken: string
    try {
      accessToken = (await patreonExchangeCode(code, redirectUri)).access_token
    } catch (error) {
      logger.error('[entitlements] patreonExchangeCode error', error)
      if (error instanceof PatreonError) {
        if (error.status === 429) return AppError.tooManyRequests(RATE_LIMITED)
        if (error.status === 400 && error.code === 'invalid_grant') {
          return AppError.badRequest('Authorization code invalid or already used. Try again.')
        }
        if (error.status === 401 && error.code === 'invalid_grant') {
          return AppError.badRequest('Invalid grant: Redirect URI mismatch or code already used.')
        }
      }
      return AppError.internalError('Patreon token exchange failed')
    }

    try {
      return await patreonFetchIdentity(accessToken)
    } catch (error) {
      logger.error('[entitlements] patreonFetchIdentity error', error)
      if (error instanceof PatreonError && error.status === 429) {
        return AppError.tooManyRequests(RATE_LIMITED)
      }
      return AppError.internalError('Patreon identity fetch failed')
    }
  }

  /** A failure is logged and does not undo the access the user already has. */
  private async saveAccount(userId: string, account: PatreonAccount) {
    const externalId = account.identity.data?.id
    if (!externalId) return
    try {
      await this.entitlements.upsertExternalAccount({
        userId,
        provider: 'patreon',
        externalId,
        email: account.identity.data?.attributes?.email,
        data: account.raw,
      })
    } catch (error) {
      logger.error('[entitlements] externalAccount upsert failed', error)
    }
  }

  private async recordGrantEvent(userId: string, account: PatreonAccount) {
    try {
      await this.entitlements.recordProcessedWebhookEvent({
        source: EntitlementSource.PATREON,
        eventId: `oauth:${Date.now()}:${userId}`,
        payload: account.raw,
      })
    } catch (error) {
      logger.error('[entitlements] webhookEvent create failed', error)
    }
  }
}

export function createPatreonLinkService(prisma: PrismaClient) {
  return new PatreonLinkService(new EntitlementsRepository(prisma))
}
