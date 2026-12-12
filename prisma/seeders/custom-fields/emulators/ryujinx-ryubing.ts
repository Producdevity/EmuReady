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
    emulator: 'Ryujinx/Ryubing',
    config: defineCustomFieldConfig([
      [
        null,
        [
          EMULATOR_VERSION_FIELD,
          {
            name: 'graphics_api',
            label: 'Graphics API',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'Vulkan (Recommended)', label: 'Vulkan (Recommended)' },
              { value: 'OpenGL', label: 'OpenGL' },
            ],
            defaultValue: 'Vulkan (Recommended)',
          },
          {
            name: 'resolution_scale',
            label: 'Resolution Scale',
            type: CustomFieldType.RANGE,
            isRequired: true,
            defaultValue: 1,
            rangeMin: 0,
            rangeMax: 100,
            rangeUnit: '',
            rangeDecimals: 0,
          },
          {
            name: 'vsync',
            label: 'VSync',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              {
                value: 'Match Emulated Display (Default)',
                label: 'Match Emulated Display (Default)',
              },
              { value: 'Off', label: 'Off' },
              { value: 'Double Buffering', label: 'Double Buffering' },
            ],
            defaultValue: 'Match Emulated Display (Default)',
          },
          {
            name: 'async_shader_compilation',
            label: 'Async Shader Compilation',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: true,
          },
          {
            name: 'memory_manager',
            label: 'Memory Manager Mode',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Host Managed (Default)', label: 'Host Managed (Default)' },
              { value: 'Software', label: 'Software' },
            ],
            defaultValue: 'Host Managed (Default)',
          },
          {
            name: 'system_region',
            label: 'System Region',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'USA', label: 'USA' },
              { value: 'Europe', label: 'Europe' },
              { value: 'Japan', label: 'Japan' },
              { value: 'Australia', label: 'Australia' },
              { value: 'China', label: 'China' },
              { value: 'Korea', label: 'Korea' },
              { value: 'Taiwan', label: 'Taiwan' },
            ],
            defaultValue: 'USA',
          },
          {
            name: 'audio_backend',
            label: 'Audio Backend (PC)',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'SDL2', label: 'SDL2' },
              { value: 'OpenAL', label: 'OpenAL' },
              { value: 'SoundIO', label: 'SoundIO' },
              { value: 'XAudio2 (Windows)', label: 'XAudio2 (Windows)' },
            ],
            defaultValue: 'SDL2',
          },
          {
            name: 'texture_recompression',
            label: 'Texture Recompression',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: false,
          },
          {
            name: 'ptc_cache',
            label: 'PPTC (Profiled Persistent Translation Cache)',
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
