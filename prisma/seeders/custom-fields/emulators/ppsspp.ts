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
    emulator: 'PPSSPP',
    config: defineCustomFieldConfig([
      [
        null,
        [
          EMULATOR_VERSION_FIELD,
          {
            name: 'backend',
            label: 'Backend',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Vulkan (Recommended)', label: 'Vulkan (Recommended)' },
              { value: 'OpenGL (Android/PC)', label: 'OpenGL (Android/PC)' },
              { value: 'Direct3D 11 (PC)', label: 'Direct3D 11 (PC)' },
              { value: 'Direct3D 9 (PC)', label: 'Direct3D 9 (PC)' },
            ],
            defaultValue: 'Vulkan (Recommended)',
          },
          {
            name: 'rendering_resolution',
            label: 'Rendering Resolution',
            type: CustomFieldType.RANGE,
            isRequired: true,
            defaultValue: 1,
            rangeMin: 0,
            rangeMax: 10,
            rangeUnit: 'x',
            rangeDecimals: 0,
          },
          {
            name: 'software_rendering',
            label: 'Software rendering (slow, accurate)',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: false,
          },
          {
            name: 'msaa',
            label: 'Antialiasing (MSAA)',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Off', label: 'Off' },
              { value: '2x MSAA', label: '2x MSAA' },
              { value: '4x MSAA', label: '4x MSAA' },
              { value: '8x MSAA', label: '8x MSAA' },
            ],
            defaultValue: 'Off',
          },
          { name: 'vsync', label: 'VSync', type: CustomFieldType.BOOLEAN, defaultValue: false },
          {
            name: 'frame_skipping',
            label: 'Frame Skipping',
            type: CustomFieldType.RANGE,
            defaultValue: 0,
            rangeMin: 0,
            rangeMax: 8,
          },
          {
            name: 'texture_filtering',
            label: 'Texture Filtering',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Auto (Default)', label: 'Auto (Default)' },
              { value: 'Nearest', label: 'Nearest' },
              { value: 'Linear', label: 'Linear' },
              { value: 'Auto Max Quality', label: 'Auto Max Quality' },
            ],
            defaultValue: 'Auto (Default)',
          },
          {
            name: 'anisotropic_filtering',
            label: 'Anisotropic Filtering',
            type: CustomFieldType.RANGE,
            defaultValue: 1,
            rangeMin: 0,
            rangeMax: 16,
            rangeUnit: 'x',
          },
          {
            name: 'texture_scaling',
            label: 'Texture Scaling',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Off', label: 'Off' },
              { value: 'xBRZ (Sharp)', label: 'xBRZ (Sharp)' },
              { value: 'Bicubic (Smooth)', label: 'Bicubic (Smooth)' },
              { value: 'Hybrid', label: 'Hybrid' },
            ],
            defaultValue: 'Off',
          },
          {
            name: 'lower_resolution_effects',
            label: 'Lower Resolution for Effects',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Off', label: 'Off' },
              { value: 'Safe', label: 'Safe' },
              { value: 'Balanced', label: 'Balanced' },
              { value: 'Aggressive', label: 'Aggressive' },
            ],
            defaultValue: 'Off',
          },
          {
            name: 'multithreaded',
            label: 'Multithreaded (MT)',
            type: CustomFieldType.BOOLEAN,
            defaultValue: true,
          },
          {
            name: 'fast_memory',
            label: 'Fast Memory',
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
