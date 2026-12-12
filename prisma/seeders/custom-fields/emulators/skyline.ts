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
    emulator: 'Skyline',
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
            name: 'api',
            label: 'API',
            type: CustomFieldType.SELECT,
            isRequired: true,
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
            name: 'anti_aliasing',
            label: 'Anti-Aliasing',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'None', label: 'None' },
              { value: 'FXAA', label: 'FXAA' },
              { value: 'SMAA', label: 'SMAA' },
            ],
            defaultValue: 'None',
          },
          {
            name: 'vsync_mode',
            label: 'VSync Mode',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Immediate (Off)', label: 'Immediate (Off)' },
              { value: 'Mailbox', label: 'Mailbox' },
              { value: 'FIFO (On)', label: 'FIFO (On)' },
              { value: 'FIFO Relaxed', label: 'FIFO Relaxed' },
            ],
            defaultValue: 'FIFO (On)',
          },
          {
            name: 'async_gpu_emulation',
            label: 'Async GPU Emulation',
            type: CustomFieldType.BOOLEAN,
            defaultValue: true,
          },
          {
            name: 'async_shader_compilation',
            label: 'Async Shader Compilation',
            type: CustomFieldType.BOOLEAN,
            defaultValue: true,
          },
          {
            name: 'cpu_accuracy',
            label: 'CPU Accuracy',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Auto', label: 'Auto' },
              { value: 'Accurate', label: 'Accurate' },
              { value: 'Unsafe', label: 'Unsafe' },
              { value: 'Paranoid', label: 'Paranoid' },
            ],
            defaultValue: 'Auto',
          },
          {
            name: 'multicore_scheduling',
            label: 'Multicore CPU Emulation',
            type: CustomFieldType.BOOLEAN,
            defaultValue: true,
          },
          {
            name: 'docked_mode',
            label: 'Docked Mode',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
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
