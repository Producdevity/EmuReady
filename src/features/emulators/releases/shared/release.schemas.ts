import { z } from 'zod'
import projects from './projects.json'

export const EMULATOR_PAGE_SIZE = 30
export const DRIVER_PAGE_SIZE = 15
const MAX_PAGE = 100
const MAX_TAG_LENGTH = 255
const emulator = z.enum(projects.emulators)
const project = z.enum([...projects.emulators, ...projects.drivers])
const tag = z
  .string()
  .min(1)
  .max(MAX_TAG_LENGTH)
  .refine(
    (value) =>
      !/[\s\\?#]/u.test(value) &&
      value.split('/').every((part) => part && part !== '.' && part !== '..'),
  )

export const ReleaseQuerySchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('page'),
    repo: project,
    page: z.int().positive().max(MAX_PAGE),
  }),
  z.strictObject({ kind: z.literal('latest'), repo: emulator }),
  z.strictObject({ kind: z.literal('tag'), repo: emulator, tag }),
])

const githubUrl = z.url({ protocol: /^https$/, hostname: /^github\.com$/ })
const asset = z.object({
  name: z.string(),
  browser_download_url: githubUrl,
  size: z.int().nonnegative(),
  digest: z.string().nullable(),
})
const release = z.object({
  tag_name: z.string().min(1),
  name: z.string().nullable(),
  body: z.string().nullable(),
  prerelease: z.boolean(),
  published_at: z.iso.datetime(),
})
export const EmulatorReleaseSchema = release.extend({
  html_url: githubUrl,
  assets: z.array(asset.extend({ updated_at: z.iso.datetime() })),
})
export const DriverReleaseSchema = release.extend({
  id: z.int().positive(),
  assets: z.array(asset.extend({ id: z.int().positive() })),
})
const checked = z.object({ checkedAt: z.iso.datetime(), stale: z.literal(true).optional() })
const page = checked.extend({ more: z.boolean() })
export const ReleaseResultSchema = z.union([
  page.extend({ releases: z.array(EmulatorReleaseSchema).max(EMULATOR_PAGE_SIZE) }),
  page.extend({ releases: z.array(DriverReleaseSchema).max(DRIVER_PAGE_SIZE) }),
  checked.extend({ release: EmulatorReleaseSchema.nullable() }),
])

export type ReleaseQuery = z.output<typeof ReleaseQuerySchema>
export type ReleaseResult = z.output<typeof ReleaseResultSchema>
