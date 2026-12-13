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
    emulator: 'AetherSX2',
    config: defineCustomFieldConfig([
      [
        null,
        [
          EMULATOR_VERSION_FIELD,
          {
            name: 'renderer',
            label: 'Renderer',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Vulkan (Recommended)', label: 'Vulkan (Recommended)' },
              { value: 'OpenGL ES', label: 'OpenGL ES' },
            ],
            defaultValue: 'Vulkan (Recommended)',
          },
          {
            name: 'bios_region',
            label: 'BIOS Region',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'USA (NTSC-U)', label: 'USA (NTSC-U)' },
              { value: 'Europe (PAL)', label: 'Europe (PAL)' },
              { value: 'Japan (NTSC-J)', label: 'Japan (NTSC-J)' },
            ],
            defaultValue: 'USA (NTSC-U)',
          },
          {
            name: 'resolution_scale',
            label: 'Internal Resolution',
            type: CustomFieldType.RANGE,
            isRequired: true,
            defaultValue: 1,
            rangeMin: 0,
            rangeMax: 100,
            rangeUnit: '',
            rangeDecimals: 0,
          },
          {
            name: 'upscale_multiplier',
            label: 'Upscale Multiplier',
            type: CustomFieldType.RANGE,
            isRequired: true,
            defaultValue: 1,
            rangeMin: 0.5,
            rangeMax: 8,
            rangeUnit: 'x',
            rangeDecimals: 1,
          },
          {
            name: 'fxaa_shader',
            label: 'FXAA Shader',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: false,
          },
          {
            name: 'multi_threaded_vu',
            label: 'Multi-threaded VU',
            type: CustomFieldType.BOOLEAN,
            defaultValue: true,
          },
          {
            name: 'speed_hacks',
            label: 'Enable Speed Hacks',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: false,
          },
          {
            name: 'threading_mode',
            label: 'Threading Mode',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Multi-threaded (Default)', label: 'Multi-threaded (Default)' },
              { value: 'Single-threaded', label: 'Single-threaded' },
            ],
            defaultValue: 'Multi-threaded (Default)',
          },
          {
            name: 'texture_filtering',
            label: 'Texture Filtering',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'Bilinear (PS2)', label: 'Bilinear (PS2)' },
              { value: 'Force Bilinear', label: 'Force Bilinear' },
              { value: 'Off', label: 'Off' },
            ],
            defaultValue: 'Bilinear (PS2)',
          },
          {
            name: 'frame_pacing',
            label: 'Frame Pacing',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: true,
          },
          {
            name: 'fast_cdvd',
            label: 'Fast CDVD',
            type: CustomFieldType.BOOLEAN,
            defaultValue: false,
          },
          YOUTUBE_FIELD,
          MEDIA_URL_FIELD,
          GAME_VERSION_FIELD,
          AVERAGE_FPS_FIELD,
          {
            name: 'ee_cycle_rate',
            label: 'EE Cycle Rate (Underclocking)',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: '50% (-3)', label: '50% (-3)' },
              { value: '60% (-2)', label: '60% (-2)' },
              { value: '75% (-1)', label: '75% (-1)' },
              { value: '100% (0)', label: '100% (0)' },
              { value: '130% (1)', label: '130% (1)' },
              { value: '180% (2)', label: '180% (2)' },
              { value: '300% (3)', label: '300% (3)' },
            ],
            defaultValue: '100% (0)',
          },
          {
            name: 'ee_cycle_skip',
            label: 'EE Cycle Skip (Overclocking)',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'Normal (0)', label: 'Normal (0)' },
              { value: 'Mild Underclock (1)', label: 'Mild Underclock (1)' },
              { value: 'Moderate Underclock (2)', label: 'Moderate Underclock (2)' },
              { value: 'Maximum Underclock (3)', label: 'Maximum Underclock (3)' },
            ],
            defaultValue: 'Normal (0)',
          },
        ],
      ],
    ]),
  },
]
