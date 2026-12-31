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
    emulator: 'Dolphin',
    config: defineCustomFieldConfig([
      [
        null,
        [
          EMULATOR_VERSION_FIELD,
          {
            name: 'emulator_fork',
            label: 'Emulator Fork',
            type: CustomFieldType.TEXT,
            placeholder: 'MMJR2',
          },
          {
            name: 'driver_version',
            label: 'Driver Version',
            type: CustomFieldType.TEXT,
            placeholder: '[Use "N/A" for PC] - Mesa Turnip driver v25.2.0 - Revision 9',
          },
          {
            name: 'graphics_backend',
            label: 'Graphics Backend',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'Vulkan', label: 'Vulkan' },
              { value: 'Direct3D 11 (PC)', label: 'Direct3D 11 (PC)' },
              { value: 'Direct3D 12 (PC)', label: 'Direct3D 12 (PC)' },
              { value: 'OpenGL', label: 'OpenGL' },
              { value: 'OpenGL ES (Android)', label: 'OpenGL ES (Android)' },
              { value: 'Metal (macOS)', label: 'Metal (macOS)' },
            ],
            defaultValue: 'Vulkan',
          },
          {
            name: 'internal_resolution',
            label: 'Internal Resolution',
            type: CustomFieldType.RANGE,
            defaultValue: 1,
            rangeMin: 0,
            rangeMax: 12,
            rangeUnit: 'x',
          },
          {
            name: 'enable_dual_core',
            label: 'Enable Dual Core',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: true,
          },
          {
            name: 'dsp_emulator',
            label: 'DSP Emulator Engine',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'HLE (Fast, Default)', label: 'HLE (Fast, Default)' },
              { value: 'LLE (Accurate, Slow)', label: 'LLE (Accurate, Slow)' },
            ],
            defaultValue: 'HLE (Fast, Default)',
          },
          {
            name: 'shader_compilation',
            label: 'Shader Compilation',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Specialized (Default)', label: 'Specialized (Default)' },
              { value: 'Hybrid Ubershaders', label: 'Hybrid Ubershaders' },
              { value: 'Exclusive Ubershaders', label: 'Exclusive Ubershaders' },
              { value: 'Skip Drawing', label: 'Skip Drawing' },
            ],
            defaultValue: 'Specialized (Default)',
          },
          {
            name: 'anti_aliasing',
            label: 'Anti-Aliasing',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'Off', label: 'Off' },
              { value: '2x MSAA', label: '2x MSAA' },
              { value: '4x MSAA', label: '4x MSAA' },
              { value: '8x MSAA', label: '8x MSAA' },
              { value: '2x SSAA', label: '2x SSAA' },
              { value: '4x SSAA', label: '4x SSAA' },
              { value: 'Other', label: 'Other' },
            ],
            defaultValue: 'Off',
          },
          {
            name: 'anisotropic_filtering',
            label: 'Anisotropic Filtering',
            type: CustomFieldType.RANGE,
            defaultValue: 1,
            rangeMin: 0,
            rangeMax: 16,
            rangeUnit: 'x',
          },
          {
            name: 'vsync',
            label: 'VSync',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: true,
          },
          {
            name: 'skip_efb_access',
            label: 'Skip EFB Access from CPU',
            type: CustomFieldType.BOOLEAN,
            defaultValue: false,
          },
          {
            name: 'ignore_format_changes',
            label: 'Ignore Format Changes',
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
