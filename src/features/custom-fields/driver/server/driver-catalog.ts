import axios, { isAxiosError } from 'axios'
import { LRUCache } from 'lru-cache'
import { z } from 'zod'
import { CACHE_DURATIONS } from '@/data/constants'
import { logger } from '@/lib/logger'
import { DRIVER_SOURCES, type DriverSource } from './driver-sources'
import { buildDriverValue, getDriverFilename } from '../shared/driver-version'
import { type DriverRelease, type DriverVersions } from '../shared/driver-version.schemas'

const GITHUB_API_URL = 'https://api.github.com/repos'
const RELEASES_PER_PAGE = 100
const MAX_PAGES = 5
const REQUEST_TIMEOUT_MS = 15_000

const GitHubReleasesSchema = z.array(
  z.object({
    tag_name: z.string(),
    name: z.string().nullable(),
    published_at: z.string().nullable(),
    assets: z.array(z.object({ name: z.string() })),
  }),
)

const GameNativeManifestSchema = z.object({
  items: z.object({ driver: z.array(z.object({ name: z.string(), url: z.string() })) }),
})

type GitHubReleases = z.infer<typeof GitHubReleasesSchema>
type ReleasesSource = Extract<DriverSource, { type: 'github-releases' }>
type ManifestSource = Extract<DriverSource, { type: 'gamenative-manifest' }>

interface SourceResult {
  releases: DriverRelease[]
  failure: 'rate-limit' | 'error' | null
}

const sourceCache = new LRUCache<string, SourceResult, { source: DriverSource }>({
  max: DRIVER_SOURCES.length,
  ttl: CACHE_DURATIONS.LOOKUP,
  allowStale: true,
  fetchMethod: async (_name, stale, { context: { source }, options }) => {
    try {
      return { releases: await fetchSource(source), failure: null }
    } catch (error) {
      options.ttl = CACHE_DURATIONS.MEDIUM
      logger.warn(`Failed to fetch drivers from ${source.name}`, error)
      return {
        releases: stale?.releases ?? [],
        failure: isRateLimitError(error) ? 'rate-limit' : 'error',
      }
    }
  },
})

function isRateLimitError(error: unknown): boolean {
  if (!isAxiosError(error)) return false
  if (error.response?.status === 429) return true
  return error.response?.status === 403 && error.response.headers['x-ratelimit-remaining'] === '0'
}

function getDriverFiles(source: ReleasesSource, release: GitHubReleases[number]): string[] {
  const files = release.assets
    .map((asset) => asset.name)
    .filter((name) =>
      source.files
        ? source.files.test(name)
        : /\.(?:zip|adpkg)$/i.test(name) && !name.toLowerCase().includes('source'),
    )
  return files.sort((a, b) => Number(isDriverPackage(b)) - Number(isDriverPackage(a)))
}

function isDriverPackage(name: string): boolean {
  return /\.adpkg(?:\.zip)?$/.test(name)
}

// Reports saved before every file was listed hold the release name with its first file.
function mapRelease(source: ReleasesSource, release: GitHubReleases[number]): DriverRelease[] {
  const title = `[${source.name}] ${release.name || release.tag_name}`
  const files = getDriverFiles(source, release)

  return files.map((file, index) => {
    const label = files.length > 1 ? `${title} (${file})` : title
    return { label, value: buildDriverValue(index === 0 ? title : label, file) }
  })
}

async function fetchReleases(source: ReleasesSource): Promise<DriverRelease[]> {
  const perPage = source.latest ?? RELEASES_PER_PAGE
  const token = process.env.GITHUB_API_TOKEN
  const releases: GitHubReleases = []

  for (let page = 1; page <= (source.latest ? 1 : MAX_PAGES); page++) {
    const response = await axios.get(`${GITHUB_API_URL}/${source.repository}/releases`, {
      params: { per_page: perPage, page },
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'EmuReady-App',
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      timeout: REQUEST_TIMEOUT_MS,
    })
    const batch = GitHubReleasesSchema.parse(response.data)
    releases.push(...batch)
    if (batch.length < perPage) break
  }

  return releases
    .sort((a, b) => (b.published_at ?? '').localeCompare(a.published_at ?? ''))
    .flatMap((release) => mapRelease(source, release))
}

async function fetchManifest(source: ManifestSource): Promise<DriverRelease[]> {
  const response = await axios.get(source.url, { timeout: REQUEST_TIMEOUT_MS })
  return GameNativeManifestSchema.parse(response.data).items.driver.map((driver) => {
    const label = `[${source.name}] ${driver.name}`
    return {
      label,
      value: buildDriverValue(label, new URL(driver.url).pathname.split('/').pop() ?? ''),
    }
  })
}

function fetchSource(source: DriverSource): Promise<DriverRelease[]> {
  return source.type === 'github-releases' ? fetchReleases(source) : fetchManifest(source)
}

function combineSources(results: SourceResult[]): DriverRelease[] {
  const releases = new Map<string, DriverRelease>()
  const listedFiles = new Set<string>()

  DRIVER_SOURCES.forEach((source, index) => {
    for (const release of results[index]?.releases ?? []) {
      const file = getDriverFilename(release.value)?.toLowerCase() ?? ''
      if (source.skipListedFiles && listedFiles.has(file)) continue
      listedFiles.add(file)
      if (!releases.has(release.value)) releases.set(release.value, release)
    }
  })

  return [...releases.values()]
}

export async function getDriverVersions(): Promise<DriverVersions> {
  const results = await Promise.all(
    DRIVER_SOURCES.map((source) => sourceCache.forceFetch(source.name, { context: { source } })),
  )
  const releases = combineSources(results)
  if (releases.length > 0) return { releases, rateLimited: false }

  return results.some((result) => result.failure === 'rate-limit')
    ? {
        releases,
        rateLimited: true,
        errorMessage: 'GitHub rate limit exceeded. Try again in a few minutes.',
      }
    : {
        releases,
        rateLimited: false,
        errorMessage: 'Failed to fetch driver versions. Please try again later.',
      }
}
