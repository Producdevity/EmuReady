import * as z from 'zod'

const TokenSchema = z.object({ sid: z.string(), exp: z.number() })

/** A request may still be on its way when its token runs out. */
const TOKEN_MARGIN_SECONDS = 5

function readToken(token: string) {
  const payload = token.split('.').at(1)
  if (!payload) return null
  try {
    const json: unknown = JSON.parse(atob(payload.replaceAll('-', '+').replaceAll('_', '/')))
    return TokenSchema.safeParse(json).data ?? null
  } catch {
    return null
  }
}

/**
 * The session the server sees in a request sent now: its id, or `null` for a visitor.
 * `undefined` while that is open, because Clerk still has to renew the token.
 * Clerk writes each cookie twice, once with the suffix of its instance.
 */
export function readSentSession(cookies: string): string | null | undefined {
  const pairs = cookies.split('; ').map((cookie) => {
    const [name = '', ...value] = cookie.split('=')
    return { name, value: value.join('=') }
  })
  const valuesOf = (name: string) =>
    pairs.filter((pair) => pair.name === name || pair.name.startsWith(`${name}_`))

  const tokens = valuesOf('__session').map(({ value }) => readToken(value))
  if (tokens.length === 0) {
    return valuesOf('__client_uat').every(({ value }) => value === '0') ? null : undefined
  }

  const id = tokens[0]?.sid
  const validUntil = Date.now() / 1000 + TOKEN_MARGIN_SECONDS
  return tokens.every((token) => token && token.sid === id && token.exp > validUntil)
    ? id
    : undefined
}
