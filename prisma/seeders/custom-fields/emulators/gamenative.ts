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
    emulator: 'GameNative',
    config: defineCustomFieldConfig([
      [
        'General',
        [
          {
            name: 'emulator_version',
            label: 'Emulator Version',
            type: CustomFieldType.TEXT,
            isRequired: true,
            placeholder: 'v0.1.4',
          },
          {
            name: 'container_variant',
            label: 'Container Variant',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'bionic', label: 'bionic' },
              { value: 'glibc', label: 'glibc' },
            ],
            defaultValue: 'bionic',
          },
          {
            name: 'wine_version',
            label: 'Wine Version',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'proton-9.0-arm64ec', label: 'proton-9.0-arm64ec' },
              { value: 'proton-9.0-x86_64', label: 'proton-9.0-x86_64' },
              { value: 'proton-10.0-arm64ec', label: 'proton-10.0-arm64ec' },
              { value: 'proton-11.0.-1-arm64ec-1', label: 'proton-11.0.-1-arm64ec-1' },
            ],
            defaultValue: 'proton-9.0-arm64ec',
          },
          {
            name: 'exec_arguments',
            label: 'Exec Arguments',
            type: CustomFieldType.TEXT,
            placeholder:
              '-noverifyfiles -nobootstrapupdate -skipinitialbootstrap -norepairfiles -nocrashmonitor -noshaders',
          },
          {
            name: 'resolution',
            label: 'Resolution (Screen Size)',
            type: CustomFieldType.TEXT,
            isRequired: true,
            defaultValue: '1280x720 (16:9)',
          },
          {
            name: 'audio_driver',
            label: 'Audio Driver',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'alsa', label: 'ALSA' },
              { value: 'pulse', label: 'PulseAudio' },
              { value: 'other', label: 'Other' },
            ],
            defaultValue: 'alsa',
          },
          {
            name: 'steam_type',
            label: 'Steam Type',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'normal', label: 'Normal' },
              { value: 'light', label: 'Light' },
              { value: 'ultra_light', label: 'Ultra Light' },
            ],
            defaultValue: 'normal',
          },
        ],
      ],
      [
        'Graphics',
        [
          {
            name: 'graphics_driver',
            label: 'Graphics Driver',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'Vortek (Universal)', label: 'Vortek (Universal)' },
              { value: 'Turnip (Adreno)', label: 'Turnip (Adreno)' },
              { value: 'VirGL (Universal)', label: 'VirGL (Universal)' },
            ],
            defaultValue: 'Vortek (Universal)',
          },
          {
            name: 'dynamic_driver_version',
            label: 'Dynamic Driver Version',
            type: CustomFieldType.TEXT,
            isRequired: true,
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
            name: 'dxvk_version',
            label: 'DXVK Version',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: '1.10.1', label: '1.10.1' },
              { value: '1.10.3', label: '1.10.3' },
              { value: 'async-1.10.3', label: 'async-1.10.3' },
              { value: '1.10.9-sarek', label: '1.10.9-sarek' },
              { value: '1.11.1-sarek', label: '1.11.1-sarek' },
              { value: '1.9.2', label: '1.9.2' },
              { value: '2.3.1', label: '2.3.1' },
              { value: '2.4-gplasync', label: '2.4-gplasync' },
              { value: '2.4.1', label: '2.4.1' },
              { value: '2.4.1-gplasync', label: '2.4.1-gplasync' },
              { value: '2.6.1-gplasync', label: '2.6.1-gplasync' },
              { value: '2.6-arm64ec', label: '2.6-arm64ec' },
              { value: '2.7.1', label: '2.7.1' },
              { value: 'other', label: 'Other (specify in notes)' },
            ],
            defaultValue: '2.6.1-gplasync',
          },
          {
            name: 'dx_wrapper_config',
            label: 'DX Wrapper Config (Version, Frame Rate, Max Memory)',
            type: CustomFieldType.TEXTAREA,
          },
          {
            name: 'max_device_memory',
            label: 'Max Device Memory',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: '0', label: '0 MB' },
              { value: '512', label: '512 MB' },
              { value: '1024', label: '1024 MB' },
              { value: '2048', label: '2048 MB' },
              { value: '4096', label: '4096 MB' },
            ],
            defaultValue: '0',
          },
          {
            name: 'use_adrenotools_turnip',
            label: 'Use Adrenotools Turnip',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: true,
          },
        ],
      ],
      [
        'Emulation',
        [
          {
            name: 'startup_selection',
            label: 'Startup Selection',
            type: CustomFieldType.SELECT,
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
            name: '32_bit_emulator',
            label: '32-bit Emulator',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'fex', label: 'FEXCore' },
              { value: 'box', label: 'Box32' },
            ],
            defaultValue: 'fex',
          },
          {
            name: '64_bit_emulator',
            label: '64-bit Emulator',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'fex', label: 'FEXCore' },
              { value: 'box', label: 'Box64' },
            ],
            defaultValue: 'fex',
          },
          {
            name: 'box64_version',
            label: 'Box64 Version',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: '0.3.4', label: '0.3.4' },
              { value: '0.3.6', label: '0.3.6' },
              { value: '0.3.7', label: '0.3.7' },
              { value: '0.3.8', label: '0.3.8' },
              { value: '0.4.0', label: '0.4.0' },
              { value: '0.4.2', label: '0.4.2' },
            ],
            defaultValue: '0.3.6',
          },
          {
            name: 'box64_preset',
            label: 'Box64 Preset',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'stability', label: 'Stability' },
              { value: 'compatibility', label: 'Compatibility' },
              { value: 'intermediate', label: 'Intermediate' },
              { value: 'performance', label: 'Performance' },
              { value: 'unity', label: 'Unity' },
              { value: 'unity_mono_bleeding_edge', label: 'Unity Mono Bleeding Edge' },
              { value: 'denuvo', label: 'Denuvo' },
              { value: 'other', label: 'Other/Custom' },
            ],
            defaultValue: 'compatibility',
          },
          {
            name: 'fex_core_version',
            label: 'FEXCore Version',
            type: CustomFieldType.TEXT,
            isRequired: true,
            defaultValue: '2603',
          },
          {
            name: 'fex_core_preset',
            label: 'FEXCore Preset',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'stability', label: 'Stability' },
              { value: 'compatibility', label: 'Compatibility' },
              { value: 'intermediate', label: 'Intermediate' },
              { value: 'performance', label: 'Performance' },
              { value: 'extreme', label: 'Extreme' },
              { value: 'denuvo', label: 'Denuvo' },
              { value: 'other', label: 'Other' },
            ],
            defaultValue: 'intermediate',
          },
        ],
      ],
      [
        'Controller',
        [
          {
            name: 'use_steam_input',
            label: 'Use Steam Input',
            type: CustomFieldType.BOOLEAN,
            defaultValue: false,
          },
          {
            name: 'enable_x_input_api',
            label: 'Enable XInput API',
            type: CustomFieldType.BOOLEAN,
            defaultValue: true,
          },
          {
            name: 'enable_direct_input_api',
            label: 'Enable DirectInput API',
            type: CustomFieldType.BOOLEAN,
            defaultValue: true,
          },
          {
            name: 'direct_input_mapper_type',
            label: 'DirectInput Mapper Type',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'standard', label: 'Standard' },
              { value: 'xinput_mapper', label: 'XInput Mapper' },
            ],
            defaultValue: 'standard',
          },
        ],
      ],
      [
        'Advanced',
        [{ name: 'env_variables', label: 'Environment Variables', type: CustomFieldType.TEXTAREA }],
      ],
      ['Game', [GAME_VERSION_FIELD, AVERAGE_FPS_FIELD, MEDIA_URL_FIELD, YOUTUBE_FIELD]],
    ]),
  },
]
