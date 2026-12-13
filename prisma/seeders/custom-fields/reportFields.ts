import { DRIVER_VERSION_FIELD_NAME } from '@/constants/customFields'
import { CustomFieldType } from '@orm'
import { type CustomFieldSeed } from './config'

// Review flags reports that copy this version, so it must not be a real release.
const EMULATOR_VERSION_PLACEHOLDER = '0.1.4'

export const EMULATOR_VERSION_FIELD = {
  name: 'emulator_version',
  label: 'Emulator Version',
  type: CustomFieldType.TEXT,
  isRequired: true,
  placeholder: EMULATOR_VERSION_PLACEHOLDER,
} as const satisfies CustomFieldSeed

/** Android emulators only: the report form shows a GPU driver picker for this field. */
export const DRIVER_VERSION_FIELD = {
  name: DRIVER_VERSION_FIELD_NAME,
  label: 'Driver Version',
  type: CustomFieldType.TEXT,
  isRequired: true,
} as const satisfies CustomFieldSeed

export const GAME_VERSION_FIELD = {
  name: 'game_version',
  label: 'Game Version',
  type: CustomFieldType.TEXT,
} as const satisfies CustomFieldSeed

export const AVERAGE_FPS_FIELD = {
  name: 'average_fps',
  label: 'Average FPS',
  type: CustomFieldType.TEXT,
} as const satisfies CustomFieldSeed

export const MEDIA_URL_FIELD = {
  name: 'media_url',
  label: 'Screenshots, Blog Post, etc',
  type: CustomFieldType.URL,
} as const satisfies CustomFieldSeed

export const YOUTUBE_FIELD = {
  name: 'youtube',
  label: 'YouTube',
  type: CustomFieldType.URL,
} as const satisfies CustomFieldSeed
