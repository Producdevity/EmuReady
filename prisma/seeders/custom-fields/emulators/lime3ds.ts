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
    emulator: 'Lime3DS',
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
            name: 'graphics_api',
            label: 'Graphics API',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'OpenGL', label: 'OpenGL' },
              { value: 'Software', label: 'Software' },
              { value: 'Vulkan', label: 'Vulkan' },
            ],
            defaultValue: 'OpenGL',
          },
          {
            name: 'resolution_factor',
            label: 'Resolution Factor',
            type: CustomFieldType.RANGE,
            defaultValue: 1,
            rangeMin: 0,
            rangeMax: 10,
            rangeUnit: 'x',
          },
          {
            name: 'texture_filter',
            label: 'Texture Filter',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'None', label: 'None' },
              { value: 'Anime4K', label: 'Anime4K' },
              { value: 'Bicubic', label: 'Bicubic' },
              { value: 'ScaleForce', label: 'ScaleForce' },
              { value: 'xBRZ', label: 'xBRZ' },
            ],
            defaultValue: 'None',
          },
          {
            name: 'texture_sampling',
            label: 'Texture Sampling',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Game Controlled', label: 'Game Controlled' },
              { value: 'Nearest Neighbor', label: 'Nearest Neighbor' },
              { value: 'Linear', label: 'Linear' },
            ],
            defaultValue: 'Game Controlled',
          },
          {
            name: 'layout_option',
            label: 'Layout Option',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Default', label: 'Default' },
              { value: 'Single Screen', label: 'Single Screen' },
              { value: 'Large Screen', label: 'Large Screen' },
              { value: 'Side by Side', label: 'Side by Side' },
              { value: 'Separate Windows', label: 'Separate Windows' },
            ],
            defaultValue: 'Default',
          },
          {
            name: 'swap_screen',
            label: 'Swap Screen',
            type: CustomFieldType.BOOLEAN,
            defaultValue: false,
          },
          {
            name: 'upright_screen',
            label: 'Upright Screen',
            type: CustomFieldType.BOOLEAN,
            defaultValue: false,
          },
          {
            name: 'use_hw_shader',
            label: 'Use Hardware Shader',
            type: CustomFieldType.BOOLEAN,
            defaultValue: true,
          },
          {
            name: 'use_shader_jit',
            label: 'Use Shader JIT',
            type: CustomFieldType.BOOLEAN,
            defaultValue: true,
          },
          {
            name: 'use_vsync_new',
            label: 'Use VSync',
            type: CustomFieldType.BOOLEAN,
            defaultValue: true,
          },
          {
            name: 'shaders_accurate_mul',
            label: 'Shaders Accurate Multiplication',
            type: CustomFieldType.BOOLEAN,
            defaultValue: false,
          },
          {
            name: 'use_disk_shader_cache',
            label: 'Use Disk Shader Cache',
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
