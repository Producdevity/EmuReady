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
    emulator: 'Cxbx-Reloaded',
    config: defineCustomFieldConfig([
      [
        null,
        [
          EMULATOR_VERSION_FIELD,
          {
            name: 'gpu',
            label: 'GPU Backend',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Vulkan', label: 'Vulkan' },
              { value: 'Direct3D 12', label: 'Direct3D 12' },
            ],
            defaultValue: 'Vulkan',
          },
          {
            name: 'resolution_scale',
            label: 'Resolution Scale',
            type: CustomFieldType.RANGE,
            defaultValue: 1,
            rangeMin: 1,
            rangeMax: 12,
            rangeUnit: 'x',
          },
          { name: 'vsync', label: 'VSync', type: CustomFieldType.BOOLEAN, defaultValue: true },
          {
            name: 'gamma_render_target_as_srgb',
            label: 'Gamma Render Target as sRGB',
            type: CustomFieldType.BOOLEAN,
            defaultValue: true,
          },
          {
            name: 'gpu_allow_invalid_fetch_constants',
            label: 'Allow Invalid Fetch Constants',
            type: CustomFieldType.BOOLEAN,
            defaultValue: false,
          },
          {
            name: 'cpu',
            label: 'CPU Backend',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'x64', label: 'x64' },
              { value: 'Any', label: 'Any' },
            ],
            defaultValue: 'x64',
          },
          MEDIA_URL_FIELD,
          YOUTUBE_FIELD,
          GAME_VERSION_FIELD,
          AVERAGE_FPS_FIELD,
        ],
      ],
    ]),
  },
]
