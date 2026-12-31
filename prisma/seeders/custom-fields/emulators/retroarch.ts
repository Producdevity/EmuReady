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
    emulator: 'RetroArch',
    config: defineCustomFieldConfig([
      [
        null,
        [
          EMULATOR_VERSION_FIELD,
          {
            name: 'core',
            label: 'Core',
            type: CustomFieldType.TEXT,
            isRequired: true,
            placeholder: 'bsnes',
          },
          {
            name: 'video_driver',
            label: 'Video Driver',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Vulkan', label: 'Vulkan' },
              { value: 'OpenGL', label: 'OpenGL' },
              { value: 'Direct3D 11', label: 'Direct3D 11' },
              { value: 'Direct3D 12', label: 'Direct3D 12' },
            ],
            defaultValue: 'Vulkan',
          },
          {
            name: 'video_scale',
            label: 'Video Scale',
            type: CustomFieldType.RANGE,
            defaultValue: 1,
            rangeMin: 1,
            rangeMax: 10,
            rangeUnit: 'x',
          },
          { name: 'vsync', label: 'VSync', type: CustomFieldType.BOOLEAN, defaultValue: true },
          {
            name: 'frame_delay',
            label: 'Frame Delay',
            type: CustomFieldType.RANGE,
            defaultValue: 0,
            rangeMin: 0,
            rangeMax: 99,
            rangeUnit: 'ms',
          },
          {
            name: 'hard_gpu_sync',
            label: 'Hard GPU Sync',
            type: CustomFieldType.BOOLEAN,
            defaultValue: false,
          },
          {
            name: 'gpu_sync_frames',
            label: 'GPU Sync Frames',
            type: CustomFieldType.RANGE,
            defaultValue: 0,
            rangeMin: 0,
            rangeMax: 3,
          },
          { name: 'rewind', label: 'Rewind', type: CustomFieldType.BOOLEAN, defaultValue: false },
          {
            name: 'run_ahead',
            label: 'Run-Ahead',
            type: CustomFieldType.RANGE,
            defaultValue: 0,
            rangeMin: 0,
            rangeMax: 12,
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
