import { z } from 'zod'
import { GITHUB_PROJECTS } from './projects'

const MAX_PAGE = 100
const MAX_TAG_LENGTH = 255

const repo = z.enum(GITHUB_PROJECTS)
// "." and ".." would change the address of the request to GitHub.
const tag = z
  .string()
  .min(1)
  .max(MAX_TAG_LENGTH)
  .refine((value) => value !== '.' && value !== '..', 'Enter the tag of a release')

export const GitHubReleaseQuerySchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('page'), repo, page: z.int().positive().max(MAX_PAGE) }),
  z.strictObject({ kind: z.literal('latest'), repo }),
  z.strictObject({ kind: z.literal('tag'), repo, tag }),
])

const githubUrl = z.url({ protocol: /^https$/, hostname: /^github\.com$/ })

export const GitHubReleaseSchema = z.object({
  id: z.int().positive(),
  tag_name: z.string().min(1),
  name: z.string().nullable(),
  body: z.string().nullable(),
  html_url: githubUrl,
  prerelease: z.boolean(),
  published_at: z.iso.datetime(),
  assets: z.array(
    z.object({
      id: z.int().positive(),
      name: z.string(),
      browser_download_url: githubUrl,
      size: z.int().nonnegative(),
      digest: z.string().nullable(),
      updated_at: z.iso.datetime(),
    }),
  ),
})

const answer = z.object({
  checkedAt: z.iso.datetime(),
  /** GitHub could not be asked again, so this is the last known answer. */
  stale: z.literal(true).optional(),
})
const single = answer.extend({ release: GitHubReleaseSchema.nullable() })

export const GitHubReleaseResultSchema = z.discriminatedUnion('kind', [
  answer.extend({
    kind: z.literal('page'),
    releases: z.array(GitHubReleaseSchema),
    more: z.boolean(),
  }),
  single.extend({ kind: z.literal('latest') }),
  single.extend({ kind: z.literal('tag') }),
])

export type GitHubReleaseQuery = z.output<typeof GitHubReleaseQuerySchema>
export type GitHubReleaseResult = z.output<typeof GitHubReleaseResultSchema>
