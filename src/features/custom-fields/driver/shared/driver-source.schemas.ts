import * as z from 'zod'

export const GitHubReleasesSchema = z.array(
  z.object({
    tag_name: z.string(),
    name: z.string().nullable(),
    published_at: z.string().nullable(),
    assets: z.array(z.object({ name: z.string() })),
  }),
)

export const GameNativeManifestSchema = z.object({
  items: z.object({ driver: z.array(z.object({ name: z.string(), url: z.string() })) }),
})

export type GitHubReleases = z.infer<typeof GitHubReleasesSchema>
