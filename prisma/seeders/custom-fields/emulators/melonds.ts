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
    emulator: 'melonDS',
    config: defineCustomFieldConfig([
      [
        null,
        [
          EMULATOR_VERSION_FIELD,
          {
            name: 'renderer',
            label: 'Renderer',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Software', label: 'Software' },
              { value: 'OpenGL', label: 'OpenGL' },
            ],
            defaultValue: 'OpenGL',
          },
          {
            name: 'resolution_scale',
            label: 'Resolution Scale',
            type: CustomFieldType.RANGE,
            defaultValue: 1,
            rangeMin: 1,
            rangeMax: 16,
            rangeUnit: 'x',
          },
          {
            name: 'texture_filtering',
            label: 'Texture Filtering',
            type: CustomFieldType.BOOLEAN,
            defaultValue: true,
          },
          {
            name: 'anti_aliasing',
            label: 'Anti-Aliasing',
            type: CustomFieldType.BOOLEAN,
            defaultValue: false,
          },
          {
            name: 'threaded_rendering',
            label: 'Threaded Rendering',
            type: CustomFieldType.BOOLEAN,
            defaultValue: true,
          },
          {
            name: 'jit_enabled',
            label: 'JIT Enabled',
            type: CustomFieldType.BOOLEAN,
            defaultValue: true,
          },
          {
            name: 'dsi_mode',
            label: 'DSi Mode',
            type: CustomFieldType.BOOLEAN,
            defaultValue: false,
          },
          {
            name: 'audio_interpolation',
            label: 'Audio Interpolation',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'None', label: 'None' },
              { value: 'Linear', label: 'Linear' },
              { value: 'Cosine', label: 'Cosine' },
              { value: 'Cubic', label: 'Cubic' },
            ],
            defaultValue: 'Linear',
          },
          YOUTUBE_FIELD,
          MEDIA_URL_FIELD,
          GAME_VERSION_FIELD,
          AVERAGE_FPS_FIELD,
        ],
      ],
    ]),
  },
]
