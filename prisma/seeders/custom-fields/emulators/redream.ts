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
    emulator: 'Redream',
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
            isRequired: true,
            options: [
              { value: 'OpenGL', label: 'OpenGL' },
              { value: 'Vulkan', label: 'Vulkan' },
              { value: 'Other', label: 'Other' },
            ],
            defaultValue: 'OpenGL',
          },
          {
            name: 'resolution',
            label: 'Resolution',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: '640x480', label: '640x480 (Original)' },
              { value: '1280x960', label: '1280x960 (2x)' },
              { value: '1920x1440', label: '1920x1440 (3x)' },
              { value: '2560x1920', label: '2560x1920 (4x)' },
              { value: 'Other', label: 'Other' },
            ],
            defaultValue: '640x480',
          },
          {
            name: 'region',
            label: 'Region',
            type: CustomFieldType.SELECT,
            isRequired: true,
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
            isRequired: true,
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
            rangeMin: 0,
            rangeMax: 100,
            rangeUnit: '',
            rangeDecimals: 0,
          },
          {
            name: 'enable_ta_stats',
            label: 'Enable TA Stats',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: false,
          },
          {
            name: 'enable_pvr_stats',
            label: 'Enable PVR Stats',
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
