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
    emulator: 'Vita3K',
    config: defineCustomFieldConfig([
      [
        null,
        [
          EMULATOR_VERSION_FIELD,
          {
            name: 'alternative_version_fork',
            label: 'Alternative Version / Fork',
            type: CustomFieldType.TEXT,
            placeholder: 'Vita3K ZX',
          },
          {
            name: 'backend_renderer',
            label: 'Backend Renderer',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'OpenGL', label: 'OpenGL' },
              { value: 'Vulkan', label: 'Vulkan' },
            ],
            defaultValue: 'OpenGL',
          },
          {
            name: 'gpu_backend',
            label: 'GPU Backend',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Unicorn', label: 'Unicorn' },
              { value: 'Dynarmic', label: 'Dynarmic' },
            ],
            defaultValue: 'Dynarmic',
          },
          {
            name: 'resolution_multiplier',
            label: 'Resolution Multiplier',
            type: CustomFieldType.RANGE,
            defaultValue: 1,
            rangeMin: 0.5,
            rangeMax: 8,
            rangeUnit: 'x',
            rangeDecimals: 2,
          },
          {
            name: 'anisotropic_filtering',
            label: 'Anisotropic Filtering',
            type: CustomFieldType.SELECT,
            options: [
              { value: '1x', label: '1x (Off)' },
              { value: '2x', label: '2x' },
              { value: '4x', label: '4x' },
              { value: '8x', label: '8x' },
              { value: '16x', label: '16x' },
            ],
            defaultValue: '1x',
          },
          {
            name: 'texture_cache',
            label: 'Texture Cache',
            type: CustomFieldType.BOOLEAN,
            defaultValue: true,
          },
          {
            name: 'shader_cache',
            label: 'Shader Cache',
            type: CustomFieldType.BOOLEAN,
            defaultValue: true,
          },
          {
            name: 'spirv_shader',
            label: 'SPIR-V Shader',
            type: CustomFieldType.BOOLEAN,
            defaultValue: false,
          },
          { name: 'vsync', label: 'VSync', type: CustomFieldType.BOOLEAN, defaultValue: true },
          YOUTUBE_FIELD,
          MEDIA_URL_FIELD,
          GAME_VERSION_FIELD,
          AVERAGE_FPS_FIELD,
        ],
      ],
    ]),
  },
]
