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
    emulator: 'DraStic',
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
            name: 'renderer',
            label: 'Renderer',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Software', label: 'Software' },
              { value: 'OpenGL', label: 'OpenGL' },
              { value: 'OpenGL ES', label: 'OpenGL ES' },
            ],
            defaultValue: 'OpenGL',
          },
          {
            name: 'resolution_scale',
            label: 'Resolution Scale',
            type: CustomFieldType.RANGE,
            defaultValue: 1,
            rangeMin: 0,
            rangeMax: 100,
            rangeUnit: 'x',
            rangeDecimals: 0,
          },
          {
            name: 'texture_filtering',
            label: 'Texture Filtering',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'None', label: 'None' },
              { value: 'Linear', label: 'Linear' },
              { value: 'Nearest', label: 'Nearest' },
            ],
            defaultValue: 'Linear',
          },
          {
            name: 'frame_skip',
            label: 'Frame Skip',
            type: CustomFieldType.RANGE,
            isRequired: true,
            defaultValue: 0,
            rangeMin: 0,
            rangeMax: 10,
            rangeUnit: '',
            rangeDecimals: 0,
          },
          {
            name: 'threaded_3d',
            label: 'Threaded 3D',
            type: CustomFieldType.BOOLEAN,
            defaultValue: true,
          },
          {
            name: 'high_resolution_3d',
            label: 'High Resolution 3D',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: false,
          },
          {
            name: 'jit_enabled',
            label: 'JIT Enabled',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: true,
          },
          {
            name: 'sound_enabled',
            label: 'Sound Enabled',
            type: CustomFieldType.BOOLEAN,
            defaultValue: true,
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
