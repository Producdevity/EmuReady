// Exported with `pnpm custom-fields export`. A new export replaces this file.
import { defineCustomFieldConfig } from '../config'
import {
  AVERAGE_FPS_FIELD,
  EMULATOR_VERSION_FIELD,
  GAME_VERSION_FIELD,
  MEDIA_URL_FIELD,
  YOUTUBE_FIELD,
} from '../reportFields'
import { type EmulatorCustomFieldConfig } from '../sync'

export const customFieldConfigs: EmulatorCustomFieldConfig[] = [
  {
    emulator: 'Xenia',
    config: defineCustomFieldConfig([
      [
        null,
        [
          EMULATOR_VERSION_FIELD,
          YOUTUBE_FIELD,
          MEDIA_URL_FIELD,
          GAME_VERSION_FIELD,
          AVERAGE_FPS_FIELD,
        ],
      ],
    ]),
  },
]
