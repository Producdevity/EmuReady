export const EMULATOR_VERSION_FIELD_NAME = 'emulator_version'
export const DRIVER_VERSION_FIELD_NAME = 'dynamic_driver_version'
export const GAME_VERSION_FIELD_NAME = 'game_version'
export const AVERAGE_FPS_FIELD_NAME = 'average_fps'
export const MEDIA_URL_FIELD_NAME = 'media_url'
export const YOUTUBE_FIELD_NAME = 'youtube'

/** Fields about how one game ran. They are never taken over into the next report. */
export const RESULT_FIELD_NAMES: readonly string[] = [
  AVERAGE_FPS_FIELD_NAME,
  GAME_VERSION_FIELD_NAME,
  MEDIA_URL_FIELD_NAME,
  YOUTUBE_FIELD_NAME,
]

export const VERSION_FIELD_NAMES: readonly string[] = [
  EMULATOR_VERSION_FIELD_NAME,
  DRIVER_VERSION_FIELD_NAME,
]

/** Fields that describe the report. The others are settings of the emulator. */
export function isDetailField(name: string): boolean {
  return RESULT_FIELD_NAMES.includes(name) || VERSION_FIELD_NAMES.includes(name)
}
