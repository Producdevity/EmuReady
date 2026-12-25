import * as z from 'zod'

export const BooleanPreferenceSchema = z.boolean()
export const NullableStringPreferenceSchema = z.string().nullable()
export const CookiePreferencesSchema = z.object({
  necessary: z.boolean(),
  analytics: z.boolean(),
  performance: z.boolean(),
})
export const SavedCookiePreferencesSchema = CookiePreferencesSchema.nullable()
