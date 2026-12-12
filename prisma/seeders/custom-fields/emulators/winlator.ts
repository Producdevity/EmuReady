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
    emulator: 'Winlator',
    config: defineCustomFieldConfig([
      [
        null,
        [
          {
            name: 'winlator_fork',
            label: 'Winlator Fork',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'official', label: 'Official' },
              { value: 'afeimod_glibc', label: 'Afeimod Glibc' },
              { value: 'afeimod_proot', label: 'Afeimod Proot' },
              { value: 'ajay_glibc', label: 'Ajay Glibc' },
              { value: 'ajay_proot', label: 'Ajay Proot' },
              { value: 'cmod_bionic', label: 'Cmod Bionic' },
              { value: 'cmod_glibc', label: 'Cmod Glibc' },
              { value: 'cmod_proot', label: 'Cmod Proot' },
              { value: 'frost_glibc', label: 'Frost Glibc' },
              { value: 'frost_proot', label: 'Frost Proot' },
              { value: 'official_glibc', label: 'Official Glibc' },
              { value: 'official_proot', label: 'Official Proot' },
              { value: 'winmali', label: 'WinMali' },
              { value: 'longjunyu', label: 'Longjunyu' },
              { value: 'ludashi', label: 'Ludashi' },
              { value: 'other', label: 'Other' },
            ],
          },
          EMULATOR_VERSION_FIELD,
          {
            name: 'controller_support',
            label: 'Controller Support',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
          },
          {
            name: 'wine_version',
            label: 'Wine Version',
            type: CustomFieldType.TEXT,
            placeholder: '9.2 (N/A for Mali)',
          },
          {
            name: 'dynamic_driver_version',
            label: 'Turnip Driver Version',
            type: CustomFieldType.TEXT,
          },
          {
            name: 'graphics_driver',
            label: 'Graphics Driver',
            type: CustomFieldType.TEXT,
            placeholder: 'N/A for Mali',
          },
          {
            name: 'dx_wrapper',
            label: 'DX Wrapper',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'WineD3D', label: 'WineD3D' },
              { value: 'DXVK', label: 'DXVK' },
              { value: 'VKD3D', label: 'VKD3D' },
              { value: 'CNC DDraw', label: 'CNC DDraw' },
              { value: 'Other', label: 'Other' },
            ],
            defaultValue: 'DXVK',
          },
          {
            name: 'dx_wrapper_config',
            label: 'DX Wrapper Config (Version, Frame Rate, Max Memory)',
            type: CustomFieldType.TEXTAREA,
          },
          {
            name: 'audio_driver',
            label: 'Audio Driver',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'ALSA', label: 'ALSA' },
              { value: 'PulseAudio', label: 'PulseAudio' },
              { value: 'Other', label: 'Other' },
            ],
            defaultValue: 'ALSA',
          },
          { name: 'env_variables', label: 'Environment Variables', type: CustomFieldType.TEXTAREA },
          {
            name: 'box64_preset',
            label: 'Box64 Preset',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'Stability', label: 'Stability' },
              { value: 'Compatibility', label: 'Compatibility' },
              { value: 'Intermediate', label: 'Intermediate' },
              { value: 'Performance', label: 'Performance' },
              { value: 'Other/Custom', label: 'Other/Custom' },
            ],
            defaultValue: 'Intermediate',
          },
          {
            name: 'startup_selection',
            label: 'Startup Selection',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'Normal (Load all services)', label: 'Normal (Load all services)' },
              {
                value: 'Essential (Load only essential services)',
                label: 'Essential (Load only essential services)',
              },
              {
                value: 'Aggressive (Stop services on startup)',
                label: 'Aggressive (Stop services on startup)',
              },
              { value: 'Other', label: 'Other' },
            ],
            defaultValue: 'Aggressive (Stop services on startup)',
          },
          {
            name: 'box64_version',
            label: 'Box64 Version',
            type: CustomFieldType.TEXT,
            placeholder: '0.3.4 (N/A for Mali)',
          },
          {
            name: 'resolution',
            label: 'Resolution (Screen Size)',
            type: CustomFieldType.TEXT,
            isRequired: true,
            placeholder: '720p',
          },
          YOUTUBE_FIELD,
          MEDIA_URL_FIELD,
          GAME_VERSION_FIELD,
          AVERAGE_FPS_FIELD,
          {
            name: 'download_size',
            label: 'Download Size',
            type: CustomFieldType.TEXT,
            placeholder: '8 GB (Size of the game)',
          },
        ],
      ],
    ]),
  },
]
