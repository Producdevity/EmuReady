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
    emulator: 'DuckStation',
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
              { value: 'Vulkan (Recommended)', label: 'Vulkan (Recommended)' },
              { value: 'OpenGL', label: 'OpenGL' },
              { value: 'Direct3D 11 (PC)', label: 'Direct3D 11 (PC)' },
              { value: 'Direct3D 12 (PC)', label: 'Direct3D 12 (PC)' },
              { value: 'Software', label: 'Software' },
            ],
            defaultValue: 'Vulkan (Recommended)',
          },
          {
            name: 'internal_resolution',
            label: 'Internal Resolution',
            type: CustomFieldType.RANGE,
            defaultValue: 1,
            rangeMin: 0,
            rangeMax: 100,
          },
          {
            name: 'texture_filtering',
            label: 'Texture Filtering',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Nearest-Neighbor', label: 'Nearest-Neighbor' },
              { value: 'Bilinear', label: 'Bilinear' },
              { value: 'Bilinear (No Edge Blending)', label: 'Bilinear (No Edge Blending)' },
              { value: 'JINC2 (Slow)', label: 'JINC2 (Slow)' },
              { value: 'xBR (Very Slow)', label: 'xBR (Very Slow)' },
            ],
            defaultValue: 'Bilinear',
          },
          {
            name: 'anti_aliasing',
            label: 'Anti-Aliasing',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Disabled', label: 'Disabled' },
              { value: '2x MSAA', label: '2x MSAA' },
              { value: '4x MSAA', label: '4x MSAA' },
              { value: '8x MSAA', label: '8x MSAA' },
              { value: '16x MSAA', label: '16x MSAA' },
              { value: '2x SSAA', label: '2x SSAA' },
              { value: '4x SSAA', label: '4x SSAA' },
              { value: '8x SSAA', label: '8x SSAA' },
              { value: '16x SSAA', label: '16x SSAA' },
            ],
            defaultValue: 'Disabled',
          },
          {
            name: 'pgxp_geometry',
            label: 'PGXP Geometry Correction',
            type: CustomFieldType.BOOLEAN,
            defaultValue: true,
          },
          {
            name: 'pgxp_texture',
            label: 'PGXP Texture Correction',
            type: CustomFieldType.BOOLEAN,
            defaultValue: false,
          },
          {
            name: 'widescreen_hack',
            label: 'Widescreen Hack',
            type: CustomFieldType.BOOLEAN,
            defaultValue: false,
          },
          {
            name: 'cpu_overclock',
            label: 'CPU Overclock',
            type: CustomFieldType.RANGE,
            defaultValue: 100,
            rangeMin: 0,
            rangeMax: 100,
          },
          {
            name: 'gpu_overclock',
            label: 'GPU Overclock',
            type: CustomFieldType.RANGE,
            defaultValue: 100,
            rangeMin: 0,
            rangeMax: 100,
          },
          {
            name: 'cdrom_read_speedup',
            label: 'CD-ROM Read Speedup',
            type: CustomFieldType.RANGE,
            defaultValue: 1,
            rangeMin: 0,
            rangeMax: 100,
          },
          {
            name: 'cdrom_seek_speedup',
            label: 'CD-ROM Seek Speedup',
            type: CustomFieldType.RANGE,
            defaultValue: 1,
            rangeMin: 0,
            rangeMax: 100,
          },
          { name: 'vsync', label: 'VSync', type: CustomFieldType.BOOLEAN, defaultValue: true },
          {
            name: 'audio_backend',
            label: 'Audio Backend',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Cubeb', label: 'Cubeb' },
              { value: 'SDL', label: 'SDL' },
              { value: 'XAudio2 (Windows)', label: 'XAudio2 (Windows)' },
              { value: 'Null', label: 'Null (No Audio)' },
            ],
            defaultValue: 'Cubeb',
          },
          {
            name: 'recompiler',
            label: 'CPU Recompiler',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Fastest (Cached Interpreter)', label: 'Fastest (Cached Interpreter)' },
              { value: 'Fast (Recompiler)', label: 'Fast (Recompiler)' },
              { value: 'Accurate (Interpreter)', label: 'Accurate (Interpreter)' },
            ],
            defaultValue: 'Fast (Recompiler)',
          },
          {
            name: 'memory_card_type',
            label: 'Memory Card Type',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Shared Between All Games', label: 'Shared Between All Games' },
              { value: 'Per Game', label: 'Per Game' },
              { value: 'Per Game Title', label: 'Per Game Title' },
              { value: 'None', label: 'None' },
            ],
            defaultValue: 'Per Game Title',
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
