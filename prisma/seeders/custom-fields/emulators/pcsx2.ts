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
    emulator: 'PCSX2',
    config: defineCustomFieldConfig([
      [
        null,
        [
          EMULATOR_VERSION_FIELD,
          {
            name: 'renderer',
            label: 'Renderer',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'Vulkan (Fastest)', label: 'Vulkan (Fastest)' },
              { value: 'OpenGL (Balance)', label: 'OpenGL (Balance)' },
              { value: 'Direct3D 11 (Fallback)', label: 'Direct3D 11 (Fallback)' },
              { value: 'Direct3D 12 (Fallback)', label: 'Direct3D 12 (Fallback)' },
              { value: 'Software (Most Accurate)', label: 'Software (Most Accurate)' },
            ],
            defaultValue: 'Vulkan (Fastest)',
          },
          {
            name: 'internal_resolution',
            label: 'Internal Resolution',
            type: CustomFieldType.RANGE,
            defaultValue: 1,
            rangeMin: 1,
            rangeMax: 25,
            rangeUnit: 'x',
          },
          {
            name: 'aspect_ratio',
            label: 'Aspect Ratio',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Auto (4:3) Recommended', label: 'Auto (4:3) Recommended' },
              { value: 'Fit to Window/Fullscreen', label: 'Fit to Window/Fullscreen' },
              { value: 'Widescreen (16:9)', label: 'Widescreen (16:9)' },
            ],
            defaultValue: 'Auto (4:3) Recommended',
          },
          {
            name: 'texture_filtering',
            label: 'Texture Filtering',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Bilinear (PS2) Default', label: 'Bilinear (PS2) Default' },
              { value: 'Force Bilinear', label: 'Force Bilinear' },
              { value: 'Off', label: 'Off' },
            ],
            defaultValue: 'Bilinear (PS2) Default',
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
            name: 'anti_aliasing',
            label: 'Anti-Aliasing (FXAA)',
            type: CustomFieldType.BOOLEAN,
            defaultValue: false,
          },
          {
            name: 'anti_blur',
            label: 'Anti Blur',
            type: CustomFieldType.BOOLEAN,
            defaultValue: false,
          },
          {
            name: 'deinterlacing',
            label: 'Deinterlacing',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Automatic (Default)', label: 'Automatic (Default)' },
              { value: 'Native Progressive Scan', label: 'Native Progressive Scan' },
              { value: 'Weave', label: 'Weave' },
              { value: 'Bob', label: 'Bob' },
              { value: 'Blend', label: 'Blend' },
            ],
            defaultValue: 'Automatic (Default)',
          },
          {
            name: 'ee_cyclerate',
            label: 'EE Cycle Rate',
            type: CustomFieldType.RANGE,
            defaultValue: 0,
            rangeMin: -3,
            rangeMax: 3,
          },
          {
            name: 'vu_cycle_stealing',
            label: 'VU Cycle Stealing',
            type: CustomFieldType.RANGE,
            defaultValue: 0,
            rangeMin: 0,
            rangeMax: 3,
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
