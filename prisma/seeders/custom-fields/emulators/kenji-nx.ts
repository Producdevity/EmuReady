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
    emulator: 'Kenji-NX',
    config: defineCustomFieldConfig([
      [
        null,
        [
          EMULATOR_VERSION_FIELD,
          GAME_VERSION_FIELD,
          {
            name: 'docked_mode',
            label: 'Docked Mode',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: false,
          },
          {
            name: 'vsync',
            label: 'VSync',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'Switch', label: 'Switch' },
              { value: 'Unbounded', label: 'Unbounded' },
            ],
            defaultValue: 'Switch',
          },
          {
            name: 'dram_size',
            label: 'DRAM Size',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: '4GiB', label: '4GiB' },
              { value: '6GiB', label: '6GiB' },
              { value: '8GiB', label: '8GiB' },
              { value: '10GiB', label: '10GiB' },
              { value: '12GiB', label: '12GiB' },
            ],
            defaultValue: '4GiB',
          },
          {
            name: 'fs_integrity_check',
            label: 'Fs Integrity Check',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: false,
          },
          {
            name: 'ignore_missing_services',
            label: 'Ignore Missing Services',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: false,
          },
          {
            name: 'performance_mode',
            label: 'Performance Mode',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: false,
          },
          {
            name: 'nce',
            label: 'NCE (Native Code Execution)',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: false,
          },
          {
            name: 'pptc',
            label: 'PPTC (Profiled Persistent Translation Cache)',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: true,
          },
          {
            name: 'low_power_pptc',
            label: 'Low-Power PPTC',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: false,
          },
          {
            name: 'jit_cache_eviction',
            label: 'Jit Cache Eviction',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: false,
          },
          {
            name: 'memory_manager_mode',
            label: 'Memory Manager Mode',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'Software', label: 'Software' },
              { value: 'Host (fast)', label: 'Host (fast)' },
              {
                value: 'Host Unchecked (fastest, unsafe)',
                label: 'Host Unchecked (fastest, unsafe)',
              },
            ],
            defaultValue: 'Host Unchecked (fastest, unsafe)',
          },
          {
            name: 'shader_cache',
            label: 'Shader Cache',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: true,
          },
          {
            name: 'texture_recompression',
            label: 'Texture Recompression',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: false,
          },
          {
            name: 'macro_hle',
            label: 'Macro HLE',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: false,
          },
          {
            name: 'resolution_scale',
            label: 'Resolution Scale',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: '0.5x (360p/540p)', label: '0.5x (360p/540p)' },
              { value: '1.0x (720p/1080p)', label: '1.0x (720p/1080p)' },
              { value: '2.0x (1440p/2160p)', label: '2.0x (1440p/2160p)' },
              { value: '3.0x (2160p/3240p)', label: '3.0x (2160p/3240p)' },
              { value: '4.0x (2800p/4320p)', label: '4.0x (2800p/4320p)' },
              { value: '0.75x (540p/810p)', label: '0.75x (540p/810p)' },
            ],
            defaultValue: '1.0x (720p/1080p)',
          },
          {
            name: 'anisotropic_filtering',
            label: 'Anisotropic Filtering',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: '0x', label: '0x' },
              { value: '2x', label: '2x' },
              { value: '4x', label: '4x' },
              { value: '8x', label: '8x' },
              { value: '16x', label: '16x' },
            ],
            defaultValue: '0x',
          },
          YOUTUBE_FIELD,
          MEDIA_URL_FIELD,
          AVERAGE_FPS_FIELD,
          {
            name: 'dynamic_driver_version',
            label: 'Driver Version',
            type: CustomFieldType.TEXT,
            isRequired: true,
            placeholder: 'Select first options for non-Android devices',
          },
        ],
      ],
    ]),
  },
]
