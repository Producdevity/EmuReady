import axios from 'axios'
import { z } from 'zod'
import projects from '@/features/emulators/releases/shared/projects.json'
import {
  DRIVER_PAGE_SIZE,
  DriverReleaseSchema,
  EMULATOR_PAGE_SIZE,
  EmulatorReleaseSchema,
  type ReleaseQuery,
  type ReleaseResult,
} from '@/features/emulators/releases/shared/release.schemas'
import { githubHeaders, githubReleasesUrl, GITHUB_TIMEOUT } from '@/server/utils/github-releases'

const MAX_RESPONSE_BYTES = 16 * 1024 * 1024
const visibility = z.object({ draft: z.boolean() })

function requestUrl(input: ReleaseQuery) {
  const base = githubReleasesUrl(input.repo)
  switch (input.kind) {
    case 'latest':
      return `${base}/latest`
    case 'tag':
      return `${base}/tags/${encodeURIComponent(input.tag)}`
    case 'page': {
      const size = projects.drivers.includes(input.repo) ? DRIVER_PAGE_SIZE : EMULATOR_PAGE_SIZE
      return `${base}?per_page=${size}&page=${input.page}`
    }
  }
}

function publishedRows(data: unknown) {
  return z
    .array(z.unknown())
    .parse(data)
    .filter((row) => !visibility.parse(row).draft)
}

function parsePage(repo: string, data: unknown, link: unknown, checkedAt: string): ReleaseResult {
  const rows = publishedRows(data)
  const more = typeof link === 'string' && link.includes('rel="next"')
  if (projects.drivers.includes(repo)) {
    return {
      checkedAt,
      more,
      releases: z.array(DriverReleaseSchema).max(DRIVER_PAGE_SIZE).parse(rows),
    }
  }
  return {
    checkedAt,
    more,
    releases: z.array(EmulatorReleaseSchema).max(EMULATOR_PAGE_SIZE).parse(rows),
  }
}

export interface Snapshot {
  result: ReleaseResult
  etag: string | undefined
}

export async function fetchReleases(input: ReleaseQuery, previous?: Snapshot): Promise<Snapshot> {
  const { status, data, headers } = await axios.get<unknown>(requestUrl(input), {
    headers: {
      ...githubHeaders(),
      ...(previous?.etag && { 'If-None-Match': previous.etag }),
    },
    timeout: GITHUB_TIMEOUT,
    maxRedirects: 0,
    maxContentLength: MAX_RESPONSE_BYTES,
    validateStatus: (code) =>
      code === 200 || (code === 304 && !!previous?.etag) || (code === 404 && input.kind !== 'page'),
  })

  const checkedAt = new Date().toISOString()
  if (status === 304 && previous) {
    return { ...previous, result: { ...previous.result, checkedAt } }
  }
  const etag = typeof headers.etag === 'string' ? headers.etag : undefined
  if (input.kind === 'page')
    return { result: parsePage(input.repo, data, headers.link, checkedAt), etag }

  const release =
    status === 404 || visibility.parse(data).draft ? null : EmulatorReleaseSchema.parse(data)
  return { result: { release, checkedAt }, etag }
}
