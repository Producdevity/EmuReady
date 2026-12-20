type Directive = { name: string; sources: string[] }

// A Clerk publishable key is `pk_test_` or `pk_live_` followed by the base64 of the instance's
// frontend API host and a trailing `$`.
function clerkFrontendHosts(publishableKey: string | undefined): string[] {
  if (!publishableKey) return []
  const encoded = /^pk_(?:test|live)_([A-Za-z0-9+/]+={0,2})$/.exec(publishableKey)?.[1]
  const decoded = encoded ? Buffer.from(encoded, 'base64').toString('utf8') : ''
  if (!/^[a-z0-9.-]+\$$/.test(decoded)) {
    throw new Error('NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY is not a Clerk publishable key')
  }
  return [decoded.slice(0, -1)]
}

function createDirectives(clerkHosts: string[]): Directive[] {
  return [
    {
      name: 'default-src',
      sources: ["'self'"],
    },
    {
      name: 'script-src',
      sources: [
        "'self'",
        "'unsafe-inline'",
        "'unsafe-eval'",
        'https://www.googletagmanager.com',
        'https://static.cloudflareinsights.com',
        'https://*.clerk.com',
        ...clerkHosts.map((host) => `https://${host}`),
        'https://challenges.cloudflare.com',
        'https://vercel.live',
        'https://*.vercel.live',
        'https://unpkg.com',
      ],
    },
    {
      name: 'style-src',
      sources: [
        "'self'",
        "'unsafe-inline'",
        'https://*.clerk.com',
        ...clerkHosts.map((host) => `https://${host}`),
        'https://unpkg.com',
      ],
    },
    {
      name: 'img-src',
      sources: ["'self'", 'data:', 'https:'],
    },
    {
      name: 'font-src',
      sources: [
        "'self'",
        'https://*.clerk.com',
        ...clerkHosts.map((host) => `https://${host}`),
        'https://vercel.live',
        'data:',
      ],
    },
    {
      name: 'connect-src',
      sources: [
        "'self'",
        'https://*.google-analytics.com',
        'https://www.googletagmanager.com',
        'https://api.mymemory.translated.net',
        'https://*.clerk.com',
        // Clerk's fraud checks probe these hosts on several ports; a source without a port allows only 443.
        'https://*.protect.clerk.com:*',
        ...clerkHosts.map((host) => `https://${host}`),
        'https://challenges.cloudflare.com',
        ...clerkHosts.map((host) => `wss://${host}`),
        'https://clerk-telemetry.com',
        'https://vercel.live',
        'https://*.vercel.live',
        'wss://ws-us3.pusher.com',
        'https://api.github.com',
        'https://*.ingest.sentry.io',
        'https://*.ingest.us.sentry.io',
        'https://*.r2.cloudflarestorage.com',
        'https://cdn.emuready.com',
        'https://retrocatalog.com',
      ],
    },
    {
      name: 'frame-src',
      sources: [
        "'self'",
        'blob:',
        'https://*.clerk.com',
        ...clerkHosts.map((host) => `https://${host}`),
        'https://challenges.cloudflare.com',
        'https://vercel.live',
        'https://*.vercel.live',
      ],
    },
    {
      name: 'worker-src',
      sources: ["'self'", 'blob:'],
    },
    {
      name: 'object-src',
      sources: ["'none'"],
    },
    {
      name: 'base-uri',
      sources: ["'self'"],
    },
    {
      name: 'form-action',
      sources: ["'self'"],
    },
    {
      name: 'frame-ancestors',
      sources: ["'none'"],
    },
    {
      name: 'block-all-mixed-content',
      sources: [],
    },
    {
      name: 'upgrade-insecure-requests',
      sources: [],
    },
  ]
}

export function createContentSecurityPolicy(clerkPublishableKey: string | undefined): string {
  return createDirectives(clerkFrontendHosts(clerkPublishableKey))
    .map((directive) => [directive.name, ...directive.sources].join(' '))
    .join('; ')
}
