import * as z from 'zod'
import { isValidImageFilename } from '@/utils/imageValidation'

const webUrl = (label: string) =>
  z.url({
    protocol: /^https?$/,
    error: `${label} must be a valid URL that starts with https:// or http://`,
  })

const updateEmulatorSchema = z.object({
  name: z
    .string()
    .min(1, 'Emulator name is required')
    .max(100, 'Emulator name must be less than 100 characters')
    .trim(),
  logo: z
    .string()
    .refine((val) => val === '' || isValidImageFilename(val), {
      error: 'Logo must be a valid image filename (jpg, jpeg, png, gif, webp)',
    })
    .optional()
    .or(z.literal('')),
  description: z
    .string()
    .max(5000, 'Description must be less than 5000 characters')
    .optional()
    .or(z.literal('')),
  repositoryUrl: webUrl('Repository URL').optional().or(z.literal('')),
  officialUrl: webUrl('Official URL').optional().or(z.literal('')),
  androidGithubRepoUrl: webUrl('Android GitHub Repo URL').optional().or(z.literal('')),
})

export default updateEmulatorSchema
export type UpdateEmulatorFormData = z.infer<typeof updateEmulatorSchema>
