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
    emulator: 'Cemu',
    config: defineCustomFieldConfig([
      [
        null,
        [
          EMULATOR_VERSION_FIELD,
          {
            name: 'dynamic_driver_version',
            label: 'Driver Version',
            type: CustomFieldType.TEXT,
            isRequired: true,
            placeholder: '[Use "N/A" for PC] - Mesa Turnip driver v25.2.0 - Revision 9',
          },
          {
            name: 'resolution',
            label: 'Resolution',
            type: CustomFieldType.TEXT,
            placeholder: '1280x720',
          },
          {
            name: 'graphics_api',
            label: 'Graphics API',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'Vulkan (Recommended)', label: 'Vulkan (Recommended)' },
              { value: 'OpenGL', label: 'OpenGL' },
              { value: 'Direct3D 12', label: 'Direct3D 12' },
              { value: 'Other', label: 'Other' },
            ],
            defaultValue: 'Vulkan (Recommended)',
          },
          {
            name: 'vsync',
            label: 'VSync',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              {
                value: 'Match Emulated Display (Experimental)',
                label: 'Match Emulated Display (Experimental)',
              },
              { value: 'Off', label: 'Off' },
              { value: 'Double Buffering', label: 'Double Buffering' },
            ],
            defaultValue: 'Match Emulated Display (Experimental)',
          },
          {
            name: 'async_shader_compiler',
            label: 'Async Shader Compiler',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: true,
          },
          {
            name: 'gpu_buffer_cache_accuracy',
            label: 'GPU Buffer Cache Accuracy',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'High (Slow)', label: 'High (Slow)' },
              { value: 'Medium (Default)', label: 'Medium (Default)' },
              { value: 'Low (Fast)', label: 'Low (Fast)' },
            ],
            defaultValue: 'Medium (Default)',
          },
          {
            name: 'console_region',
            label: 'Console Region',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Auto (Default)', label: 'Auto (Default)' },
              { value: 'USA', label: 'USA' },
              { value: 'Europe', label: 'Europe' },
              { value: 'Japan', label: 'Japan' },
              { value: 'China', label: 'China' },
              { value: 'Korea', label: 'Korea' },
              { value: 'Taiwan', label: 'Taiwan' },
            ],
            defaultValue: 'Auto (Default)',
          },
          {
            name: 'upscale_filter',
            label: 'Upscale Filter',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'Bilinear', label: 'Bilinear' },
              { value: 'Bicubic', label: 'Bicubic' },
              { value: 'Other', label: 'Other' },
            ],
            defaultValue: 'Bilinear',
          },
          {
            name: 'audio_api',
            label: 'Audio API (PC)',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'XAudio2 (Windows)', label: 'XAudio2 (Windows)' },
              { value: 'Cubeb (Mac/Linux)', label: 'Cubeb (Mac/Linux)' },
              { value: 'N/A', label: 'N/A' },
            ],
            defaultValue: 'XAudio2 (Windows)',
          },
          {
            name: 'triple_buffering',
            label: 'Triple Buffering',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: false,
          },
          {
            name: 'precompiled_shaders',
            label: 'Precompiled Shaders',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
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
