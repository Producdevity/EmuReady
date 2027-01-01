export function getClientIdentifier(headers: Headers): string {
  // Clients can forge cf-connecting-ip unless the origin is reachable only through Cloudflare.
  if (process.env.TRUST_CF_CONNECTING_IP === 'true') {
    const cfConnectingIp = headers.get('cf-connecting-ip')
    if (cfConnectingIp) return cfConnectingIp.trim()
  }

  const forwarded = headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0].trim()

  const realIp = headers.get('x-real-ip')
  if (realIp) return realIp.trim()

  return 'unknown'
}
