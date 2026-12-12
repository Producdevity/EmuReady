// Exported with `pnpm custom-fields export`. A new export replaces this file.
import { CustomFieldType } from '@orm'
import { defineCustomFieldConfig } from '../config'
import {
  AVERAGE_FPS_FIELD,
  GAME_VERSION_FIELD,
  MEDIA_URL_FIELD,
  YOUTUBE_FIELD,
} from '../reportFields'
import { type EmulatorCustomFieldConfig } from '../sync'

export const customFieldConfigs: EmulatorCustomFieldConfig[] = [
  {
    emulator: 'NX',
    config: defineCustomFieldConfig([
      [
        'General',
        [
          {
            name: 'emulator_version',
            label: 'Emulator Version',
            type: CustomFieldType.TEXT,
            isRequired: true,
            placeholder: 'v0.1.4',
          },
        ],
      ],
      ['Game', [AVERAGE_FPS_FIELD, GAME_VERSION_FIELD]],
      ['Media', [YOUTUBE_FIELD, MEDIA_URL_FIELD]],
    ]),
  },
]
