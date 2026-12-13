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
    emulator: 'Yaba Sanshiro',
    config: defineCustomFieldConfig([
      [
        null,
        [
          EMULATOR_VERSION_FIELD,
          {
            name: 'video_interface',
            label: 'Video Interface',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Software', label: 'Software' },
              { value: 'OpenGL ES 3.0', label: 'OpenGL ES 3.0' },
              { value: 'Vulkan', label: 'Vulkan' },
            ],
            defaultValue: 'OpenGL ES 3.0',
          },
          {
            name: 'resolution',
            label: 'Resolution',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Original', label: 'Original' },
              { value: '2x', label: '2x' },
              { value: '4x', label: '4x' },
              { value: '720p', label: '720p' },
              { value: '1080p', label: '1080p' },
            ],
            defaultValue: 'Original',
          },
          {
            name: 'polygon_generation',
            label: 'Polygon Generation',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'CPU', label: 'CPU' },
              { value: 'GPU Tessellation', label: 'GPU Tessellation' },
              { value: 'GPU Compute Shader', label: 'GPU Compute Shader' },
            ],
            defaultValue: 'CPU',
          },
          {
            name: 'mesh_mode',
            label: 'Mesh Mode',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Original', label: 'Original' },
              { value: 'Improved', label: 'Improved' },
            ],
            defaultValue: 'Original',
          },
          {
            name: 'bandpass_filter',
            label: 'Bandpass Filter',
            type: CustomFieldType.BOOLEAN,
            defaultValue: false,
          },
          {
            name: 'rotate_screen',
            label: 'Rotate Screen',
            type: CustomFieldType.SELECT,
            options: [
              { value: '0', label: '0°' },
              { value: '90', label: '90°' },
              { value: '180', label: '180°' },
              { value: '270', label: '270°' },
            ],
            defaultValue: '0',
          },
          {
            name: 'fps_mode',
            label: 'FPS Mode',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Auto', label: 'Auto' },
              { value: '50Hz', label: '50Hz' },
              { value: '60Hz', label: '60Hz' },
            ],
            defaultValue: 'Auto',
          },
          {
            name: 'sound_engine',
            label: 'Sound Engine',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'New', label: 'New' },
              { value: 'Old', label: 'Old' },
            ],
            defaultValue: 'New',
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
