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
    emulator: 'RPCS3',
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
              { value: 'Vulkan', label: 'Vulkan' },
              { value: 'OpenGL', label: 'OpenGL' },
            ],
            defaultValue: 'Vulkan',
          },
          {
            name: 'resolution_scale',
            label: 'Resolution Scale',
            type: CustomFieldType.RANGE,
            defaultValue: 100,
            rangeMin: 25,
            rangeMax: 800,
            rangeUnit: '',
            rangeDecimals: 0,
          },
          {
            name: 'anisotropic_filter',
            label: 'Anisotropic Filter',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Automatic', label: 'Automatic' },
              { value: '2x', label: '2x' },
              { value: '4x', label: '4x' },
              { value: '8x', label: '8x' },
              { value: '16x', label: '16x' },
            ],
            defaultValue: 'Automatic',
          },
          {
            name: 'anti_aliasing',
            label: 'Anti-Aliasing',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Disabled', label: 'Disabled' },
              { value: 'FXAA', label: 'FXAA' },
              { value: 'SMAA', label: 'SMAA' },
            ],
            defaultValue: 'Disabled',
          },
          { name: 'vsync', label: 'VSync', type: CustomFieldType.BOOLEAN, defaultValue: false },
          {
            name: 'frame_limit',
            label: 'Frame Limit',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Off', label: 'Off' },
              { value: '30', label: '30 FPS' },
              { value: '60', label: '60 FPS' },
              { value: 'Auto', label: 'Auto' },
            ],
            defaultValue: 'Auto',
          },
          {
            name: 'spu_threads',
            label: 'SPU Threads',
            type: CustomFieldType.RANGE,
            defaultValue: 2,
            rangeMin: 0,
            rangeMax: 100,
          },
          {
            name: 'spu_block_size',
            label: 'SPU Block Size',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Safe', label: 'Safe' },
              { value: 'Mega', label: 'Mega' },
              { value: 'Giga', label: 'Giga' },
            ],
            defaultValue: 'Safe',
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
