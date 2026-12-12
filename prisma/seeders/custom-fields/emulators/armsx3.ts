// Exported with `pnpm custom-fields export`. A new export replaces this file.
import { CustomFieldType } from '@orm'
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
    emulator: 'ARMSX3',
    config: defineCustomFieldConfig([
      ['Game', [GAME_VERSION_FIELD, AVERAGE_FPS_FIELD]],
      [
        'General',
        [
          EMULATOR_VERSION_FIELD,
          {
            name: 'dynamic_driver_version',
            label: 'Driver Version',
            type: CustomFieldType.TEXT,
            isRequired: true,
            placeholder: 'Select first options for non-Android devices',
          },
        ],
      ],
      ['Media', [YOUTUBE_FIELD, MEDIA_URL_FIELD]],
    ]),
  },
]
