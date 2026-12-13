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
    emulator: 'UTM',
    config: defineCustomFieldConfig([
      [
        null,
        [
          {
            name: 'emulator_version',
            label: 'Emulator Version',
            type: CustomFieldType.TEXT,
            isRequired: true,
          },
          {
            name: 'jit_enabled',
            label: 'JIT Enabled',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
          },
          {
            name: 'pre_configured_vm_from_utm_gallery',
            label: 'Pre-configured VM from UTM Gallery',
            type: CustomFieldType.URL,
            placeholder: 'https://mac.getutm.app/gallery/',
          },
          {
            name: 'emulated_display_card',
            label: 'Emulated Display Card',
            type: CustomFieldType.TEXT,
          },
          { name: 'vga_device_ram', label: 'VGA Device RAM', type: CustomFieldType.TEXT },
          MEDIA_URL_FIELD,
          YOUTUBE_FIELD,
          GAME_VERSION_FIELD,
          AVERAGE_FPS_FIELD,
        ],
      ],
    ]),
  },
]
