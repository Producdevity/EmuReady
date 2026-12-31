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
    emulator: 'Flycast',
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
            name: 'backend',
            label: 'Backend',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'OpenGL', label: 'OpenGL' },
              { value: 'Vulkan', label: 'Vulkan' },
            ],
            defaultValue: 'OpenGL',
          },
          {
            name: 'resolution',
            label: 'Resolution',
            type: CustomFieldType.RANGE,
            isRequired: true,
            defaultValue: 1,
            rangeMin: 0.5,
            rangeMax: 9,
            rangeUnit: 'x',
            rangeDecimals: 1,
          },
          {
            name: 'region',
            label: 'Region',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Auto', label: 'Auto' },
              { value: 'Japan', label: 'Japan' },
              { value: 'USA', label: 'USA' },
              { value: 'Europe', label: 'Europe' },
            ],
            defaultValue: 'Auto',
          },
          {
            name: 'broadcast',
            label: 'Broadcast',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Auto', label: 'Auto' },
              { value: 'NTSC', label: 'NTSC' },
              { value: 'PAL', label: 'PAL' },
              { value: 'PAL_M', label: 'PAL-M' },
              { value: 'PAL_N', label: 'PAL-N' },
            ],
            defaultValue: 'Auto',
          },
          {
            name: 'language',
            label: 'Language',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Japanese', label: 'Japanese' },
              { value: 'English', label: 'English' },
              { value: 'German', label: 'German' },
              { value: 'French', label: 'French' },
              { value: 'Spanish', label: 'Spanish' },
              { value: 'Italian', label: 'Italian' },
            ],
            defaultValue: 'English',
          },
          {
            name: 'audio_latency',
            label: 'Audio Latency',
            type: CustomFieldType.RANGE,
            defaultValue: 100,
            rangeMin: 12,
            rangeMax: 512,
            rangeUnit: 'ms',
          },
          {
            name: 'enable_ta_stats',
            label: 'Enable TA Stats',
            type: CustomFieldType.BOOLEAN,
            defaultValue: false,
          },
          {
            name: 'enable_pvr_stats',
            label: 'Enable PVR Stats',
            type: CustomFieldType.BOOLEAN,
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
