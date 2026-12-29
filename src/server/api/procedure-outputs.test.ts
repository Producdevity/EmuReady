import { describe, expect, it } from 'vitest'
import { appRouter } from './root'

const ROUTERS_WITH_OUTPUT_CONTRACTS = [
  'apiClientUsage',
  'deviceBrands',
  'devices',
  'emulators',
  'games',
  'listingReports',
  'listings',
  'pcListingReports',
  'pcListings',
  'performanceScales',
  'reportRatings',
  'social',
  'socs',
  'systems',
  'userFlags',
  'mobile.devices',
  'mobile.emulators',
  'mobile.games',
  'mobile.listingReports',
  'mobile.listings',
  'mobile.pcListingReports',
  'mobile.pcListings',
  'mobile.social',
  'mobile.users',
]

function hasOutputParser(procedure: unknown): boolean {
  if (typeof procedure !== 'function' || !('_def' in procedure)) return false
  const definition = procedure._def
  return typeof definition === 'object' && definition !== null && 'output' in definition
}

function procedurePaths(router: string): string[] {
  return Object.keys(appRouter._def.procedures).filter((path) => path.startsWith(`${router}.`))
}

describe('procedure output contracts', () => {
  it.each(ROUTERS_WITH_OUTPUT_CONTRACTS)('every %s procedure declares an output', (router) => {
    const paths = procedurePaths(router)
    const procedures = new Map(Object.entries(appRouter._def.procedures))

    expect(paths.length).toBeGreaterThan(0)
    expect(paths.filter((path) => !hasOutputParser(procedures.get(path)))).toEqual([])
  })
})
