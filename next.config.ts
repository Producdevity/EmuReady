import NextBundleAnalyzer from '@next/bundle-analyzer'
import { withSentryConfig } from '@sentry/nextjs/config'
import { createContentSecurityPolicy } from '@config/content-security-policy'
import { NEXT_IMAGE_REMOTE_PATTERNS } from '@config/image-hosts'
import { SENTRY_APPLICATION_KEY } from '@config/sentry'
import type { SentryBuildOptions } from '@sentry/nextjs/config'
import type { NextConfig } from 'next'
import type { Configuration as WebpackConfiguration } from 'webpack'

const PAGE_PATHS = '/((?!api/|_next/).*)'
// The value Next.js itself sends for dynamic pages.
const UNCACHED_PAGE_RESPONSE = {
  key: 'Cache-Control',
  value: 'private, no-cache, no-store, max-age=0, must-revalidate',
}

const isSentryEnabled = process.env.NEXT_PUBLIC_ENABLE_SENTRY === 'true'
const nextBuildId = process.env.NEXT_BUILD_ID

const nextConfig: NextConfig = {
  output: 'standalone',

  async rewrites() {
    return [
      {
        source: '/assets/emulators/:logo.png',
        destination: '/assets/emulators/:logo.webp',
      },
    ]
  },

  // Keep build identity stable and protect clients from version skew while
  // Coolify briefly overlaps the old and new containers during deployment.
  ...(nextBuildId ? { deploymentId: nextBuildId, generateBuildId: () => nextBuildId } : {}),

  images: {
    unoptimized: process.env.NEXT_IMAGE_UNOPTIMIZED === 'true',
    qualities: [50, 75, 85, 100],
    maximumRedirects: 0,
    maximumResponseBody: 5_000_000,
    localPatterns: [
      { pathname: '/_next/**' },
      { pathname: '/placeholder/**' },
      { pathname: '/assets/android-app/**' },
      { pathname: '/uploads/**' },
    ],
    remotePatterns: NEXT_IMAGE_REMOTE_PATTERNS,
  },

  allowedDevOrigins: ['dev.emuready.com', '127.0.0.1'],

  // AGENTS.md has its own Next.js section; stop `next dev` from writing managed blocks into it.
  agentRules: false,

  cacheComponents: true,

  cacheLife: {
    'seo-record': {
      stale: 300,
      revalidate: 3600,
      expire: 86400,
    },
    'seo-report': {
      stale: 300,
      revalidate: 1800,
      expire: 43200,
    },
    'seo-sitemap': {
      stale: 300,
      revalidate: 21600,
      expire: 172800,
    },
    'seo-miss': {
      stale: 30,
      revalidate: 60,
      expire: 300,
    },
  },

  turbopack: {
    rules: {
      '*.svg': {
        loaders: ['@svgr/webpack'],
        as: '*.js',
      },
    },
  },

  experimental: {
    agentUpgrade: false,
    optimizePackageImports: [
      '@clerk/nextjs',
      '@tanstack/react-query',
      'date-fns',
      'framer-motion',
      'lucide-react',
      '@radix-ui/react-dialog',
      '@radix-ui/react-popover',
      '@radix-ui/react-tooltip',
      '@dnd-kit/core',
      '@dnd-kit/sortable',
      'react-hook-form',
      'remeda',
      '@/components/ui',
      '@/components/icons',
      '@/hooks',
      '@/lib',
      '@/utils',
    ],
  },

  serverExternalPackages: ['@prisma/client', 'jsdom', 'markdown-it', 'dompurify'],

  outputFileTracingIncludes: {
    '/*': ['docs/**/*.md', 'prisma/generated/client/**'],
  },

  outputFileTracingExcludes: {
    // apply to all server routes
    '/*': [
      'backups/**/*',
      'test-results/**/*',
      'playwright-report/**/*',
      'blob-report/**/*',
      'coverage/**/*',
      '**/*.sql',
      '**/*.pgdump',
      '**/*.data.sql',
      '**/*.zip',
      '**/*.trace.zip',
      '**/*.webm',
      '**/*.png',
      'tsconfig.tsbuildinfo',
      '.next/cache/**/*',
      'node_modules/**/*.md',
      'node_modules/**/*.txt',
      'node_modules/**/README*',
      'node_modules/**/CHANGELOG*',
      'node_modules/**/LICENSE*',
      'node_modules/**/*.test.*',
      'node_modules/**/*.spec.*',
      'node_modules/**/test/**/*',
      'node_modules/**/tests/**/*',
      'node_modules/**/examples/**/*',
      'node_modules/**/docs/**/*',
    ],
  },

  webpack: (config: WebpackConfiguration) => {
    config.module?.rules?.push({
      test: /\.svg$/,
      use: ['@svgr/webpack'],
    })

    return config
  },

  async headers() {
    return [
      {
        source: '/sw.js',
        headers: [{ key: 'Cache-Control', value: 'no-store, no-cache, must-revalidate' }],
      },
      {
        source: '/favicon/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, must-revalidate' }],
      },
      {
        source: '/(.*)',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: createContentSecurityPolicy(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY),
          },
          { key: 'X-XSS-Protection', value: '1; mode=block' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
      // Browsers honour the stale-while-revalidate that Next.js sends for prerendered pages and
      // would replay a page or navigation payload from an older deployment into the new client.
      {
        source: PAGE_PATHS,
        has: [{ type: 'header', key: 'accept', value: '.*text/html.*' }],
        headers: [UNCACHED_PAGE_RESPONSE],
      },
      {
        source: PAGE_PATHS,
        has: [{ type: 'header', key: 'rsc' }],
        headers: [UNCACHED_PAGE_RESPONSE],
      },
    ]
  },
}

const withBundleAnalyzer = NextBundleAnalyzer({
  enabled: process.env.ANALYZE === 'true',
})

const analyzedConfig = withBundleAnalyzer(nextConfig)

const sentryBuildOptions: SentryBuildOptions = {
  org: 'hexelnet',
  project: 'emuready',
  release: { name: nextBuildId || undefined },
  silent: !process.env.CI,
  widenClientFileUpload: true,
  applicationKey: SENTRY_APPLICATION_KEY,
  // Without SENTRY_AUTH_TOKEN nothing is uploaded. A failed upload leaves stack traces minified
  // but must not stop a deploy.
  errorHandler: (error) => console.warn(error),
  bundleSizeOptimizations: {
    excludeDebugStatements: true,
  },
  telemetry: false,
}

export default isSentryEnabled
  ? withSentryConfig(analyzedConfig, sentryBuildOptions)
  : analyzedConfig
