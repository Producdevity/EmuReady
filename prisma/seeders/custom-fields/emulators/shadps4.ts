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
    emulator: 'ShadPS4',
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
            name: 'gpu_backend',
            label: 'GPU Backend',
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
            defaultValue: 1,
            rangeMin: 0,
            rangeMax: 100,
          },
          {
            name: 'anisotropic_filtering',
            label: 'Anisotropic Filtering',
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
          { name: 'vsync', label: 'VSync', type: CustomFieldType.BOOLEAN, defaultValue: true },
          {
            name: 'enable_shader_validation',
            label: 'Enable Shader Validation',
            type: CustomFieldType.BOOLEAN,
            defaultValue: false,
          },
          {
            name: 'rdoc_enable',
            label: 'RenderDoc Enable',
            type: CustomFieldType.BOOLEAN,
            defaultValue: false,
          },
          {
            name: 'null_gpu',
            label: 'Null GPU',
            type: CustomFieldType.BOOLEAN,
            defaultValue: false,
          },
          {
            name: 'dump_shaders',
            label: 'Dump Shaders',
            type: CustomFieldType.BOOLEAN,
            defaultValue: false,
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
