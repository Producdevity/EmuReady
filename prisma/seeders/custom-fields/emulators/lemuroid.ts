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
    emulator: 'Lemuroid',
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
            name: 'video_driver',
            label: 'Video Driver',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'Vulkan', label: 'Vulkan' },
              { value: 'OpenGL', label: 'OpenGL' },
              { value: 'Direct3D 11', label: 'Direct3D 11' },
              { value: 'Direct3D 12', label: 'Direct3D 12' },
              { value: 'Other', label: 'Other' },
            ],
            defaultValue: 'Vulkan',
          },
          {
            name: 'video_scale',
            label: 'Video Scale',
            type: CustomFieldType.RANGE,
            defaultValue: 1,
            rangeMin: 0,
            rangeMax: 100,
            rangeUnit: 'x',
            rangeDecimals: 0,
          },
          {
            name: 'vsync',
            label: 'VSync',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: true,
          },
          {
            name: 'frame_delay',
            label: 'Frame Delay',
            type: CustomFieldType.RANGE,
            defaultValue: 0,
            rangeMin: 0,
            rangeMax: 100,
          },
          {
            name: 'hard_gpu_sync',
            label: 'Hard GPU Sync',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: false,
          },
          {
            name: 'gpu_sync_frames',
            label: 'GPU Sync Frames',
            type: CustomFieldType.RANGE,
            defaultValue: 0,
            rangeMin: 0,
            rangeMax: 100,
          },
          { name: 'rewind', label: 'Rewind', type: CustomFieldType.BOOLEAN, defaultValue: false },
          {
            name: 'run_ahead',
            label: 'Run-Ahead',
            type: CustomFieldType.RANGE,
            defaultValue: 0,
            rangeMin: 0,
            rangeMax: 100,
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
