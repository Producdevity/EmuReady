import axios from 'axios'
import { z } from 'zod'
import {
  type GitHubReleaseQuery,
  type GitHubReleaseResult,
  GitHubReleaseSchema,
} from '@/features/github-releases/shared/github-release.schemas'
import { releasesPerPage } from '@/features/github-releases/shared/projects'
import { githubHeaders, githubReleasesUrl, GITHUB_TIMEOUT } from '@/server/utils/github-releases'

const MAX_RESPONSE_BYTES = 16 * 1024 * 1024

/** A draft has no publication date yet, so it is left out before the release is read. */
const VisibilitySchema = z.object({ draft: z.boolean() })

function readReleases(data: unknown) {
  return z
    .array(z.unknown())
    .parse(data)
    .filter((row) => !VisibilitySchema.parse(row).draft)
    .map((row) => GitHubReleaseSchema.parse(row))
}

function requestUrl(query: GitHubReleaseQuery): string {
  const releases = githubReleasesUrl(query.repo)
  switch (query.kind) {
    case 'page':
      return `${releases}?per_page=${releasesPerPage(query.repo)}&page=${query.page}`
    case 'latest':
      return `${releases}/latest`
    case 'tag':
      return `${releases}/tags/${encodeURIComponent(query.tag)}`
  }
}

export interface Snapshot {
  /** Null when GitHub has no such project. */
  result: GitHubReleaseResult | null
  etag: string | undefined
}

export async function fetchReleases(
  query: GitHubReleaseQuery,
  previous?: Snapshot,
): Promise<Snapshot> {
  const { status, data, headers } = await axios.get<unknown>(requestUrl(query), {
    headers: {
      ...githubHeaders(),
      ...(previous?.etag && { 'If-None-Match': previous.etag }),
    },
    timeout: GITHUB_TIMEOUT,
    maxRedirects: 0,
    maxContentLength: MAX_RESPONSE_BYTES,
    validateStatus: (code) =>
      code === 200 || code === 404 || (code === 304 && previous?.etag !== undefined),
  })

  const checkedAt = new Date().toISOString()
  if (status === 304 && previous?.result) {
    return { ...previous, result: { ...previous.result, checkedAt } }
  }
  const isMissing = status === 404
  const etag = !isMissing && typeof headers.etag === 'string' ? headers.etag : undefined
  if (query.kind === 'page') {
    const more = typeof headers.link === 'string' && headers.link.includes('rel="next"')
    return {
      result: isMissing ? null : { kind: 'page', checkedAt, more, releases: readReleases(data) },
      etag,
    }
  }
  const [release = null] = isMissing ? [] : readReleases([data])
  return { result: { kind: query.kind, checkedAt, release }, etag }
}
