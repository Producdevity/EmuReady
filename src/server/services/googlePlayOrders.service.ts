import crypto from 'node:crypto'
import * as z from 'zod'
import { AppError } from '@/lib/errors'
import { logger } from '@/lib/logger'

const GoogleTokenResponseSchema = z.object({ access_token: z.string().min(1) })

// https://developers.google.com/android-publisher/api-ref/rest/v3/orders
const PlayOrderSchema = z.object({
  orderId: z.string(),
  state: z.string().optional(),
  lineItems: z.array(z.object({ paidAppDetails: z.object({}).optional() })).optional(),
})

export type PlayOrder = z.infer<typeof PlayOrderSchema>

function base64url(input: Buffer | string) {
  const b = Buffer.isBuffer(input) ? input : Buffer.from(input)
  return b.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_')
}

async function createAccessToken(scopes: string[]): Promise<string> {
  const clientEmail = process.env.GOOGLE_SA_CLIENT_EMAIL
  const privateKey = process.env.GOOGLE_SA_PRIVATE_KEY?.replace(/\\n/g, '\n')
  if (!clientEmail || !privateKey) return AppError.internalError('Google service account missing')

  const header = { alg: 'RS256', typ: 'JWT' }
  const now = Math.floor(Date.now() / 1000)
  const payload = {
    iss: clientEmail,
    scope: scopes.join(' '),
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  }
  const unsigned = `${base64url(JSON.stringify(header))}.${base64url(JSON.stringify(payload))}`
  const sign = crypto.createSign('RSA-SHA256')
  sign.update(unsigned)
  const signature = sign.sign(privateKey)
  const assertion = `${unsigned}.${base64url(signature)}`

  const form = new URLSearchParams()
  form.set('grant_type', 'urn:ietf:params:oauth:grant-type:jwt-bearer')
  form.set('assertion', assertion)

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  })
  if (!res.ok) {
    logger.error('[googlePlayOrders] token request failed', { status: res.status })
    return AppError.internalError('Could not verify the Google Play order')
  }
  return GoogleTokenResponseSchema.parse(await res.json()).access_token
}

export async function fetchPlayOrder(packageName: string, orderId: string): Promise<PlayOrder> {
  const token = await createAccessToken(['https://www.googleapis.com/auth/androidpublisher'])
  const url = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(
    packageName,
  )}/orders/${encodeURIComponent(orderId)}`
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
  if (res.status === HTTP_NOT_FOUND) {
    return AppError.badRequest('Google Play has no EmuReady order with this number')
  }
  if (!res.ok) {
    const detail = await res.text().catch(() => '')
    logger.error('[googlePlayOrders] orders.get failed', { status: res.status, detail })
    return AppError.internalError('Could not verify the Google Play order')
  }
  return PlayOrderSchema.parse(await res.json())
}

const HTTP_NOT_FOUND = 404

/** Only a completed purchase of the paid app unlocks downloads, not a pending, cancelled or refunded one. */
export function assertPaidAppPurchase(order: PlayOrder): void {
  if (!order.lineItems?.some((item) => item.paidAppDetails !== undefined)) {
    return AppError.badRequest('This order is not a purchase of the paid EmuReady app')
  }
  if (order.state === 'PENDING') {
    return AppError.badRequest('Google Play is still processing this order. Try again later.')
  }
  if (order.state !== 'PROCESSED') {
    return AppError.badRequest('This order was cancelled or refunded')
  }
}
