import { isAxiosError } from 'axios'
import { ms } from '@/utils/time'

export const GITHUB_TIMEOUT = ms.seconds(15)

export function githubReleasesUrl(repository: string) {
  return `https://api.github.com/repos/${repository}/releases`
}

export function githubHeaders() {
  const token = process.env.GITHUB_API_TOKEN
  return {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'EmuReady-App',
    ...(token && { Authorization: `Bearer ${token}` }),
  }
}

export function isGitHubRateLimit(error: unknown): boolean {
  if (!isAxiosError(error)) return false
  const response = error.response
  if (response?.status === 429) return true
  return (
    response?.status === 403 &&
    (response.headers['x-ratelimit-remaining'] === '0' || response.headers['retry-after'] != null)
  )
}
