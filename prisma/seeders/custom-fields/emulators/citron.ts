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
    emulator: 'Citron',
    config: defineCustomFieldConfig([
      [
        null,
        [
          {
            name: 'emulator_version',
            label: 'Emulator Version',
            type: CustomFieldType.TEXT,
            isRequired: true,
            placeholder: 'v0.1.4',
          },
          {
            name: 'dynamic_driver_version',
            label: 'Driver Version',
            type: CustomFieldType.TEXT,
            isRequired: true,
            placeholder: '[Use "N/A" for PC] - Mesa Turnip driver v25.2.0 - Revision 9',
          },
          {
            name: 'accuracy_level',
            label: 'Accuracy Level',
            type: CustomFieldType.SELECT,
            options: [
              { value: 'Normal', label: 'Normal' },
              { value: 'High', label: 'High' },
              { value: 'Extreme (Slow)', label: 'Extreme (Slow)' },
            ],
            defaultValue: 'Normal',
          },
          { name: 'resolution', label: 'Resolution', type: CustomFieldType.TEXT, isRequired: true },
          {
            name: 'vsync_mode',
            label: 'VSync Mode',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'Immediate (Off)', label: 'Immediate (Off)' },
              { value: 'Mailbox', label: 'Mailbox' },
              { value: 'FIFO (On)', label: 'FIFO (On)' },
              { value: 'FIFO Relaxed', label: 'FIFO Relaxed' },
              { value: 'N/A', label: 'N/A' },
            ],
            defaultValue: 'FIFO (On)',
          },
          {
            name: 'window_adapting_filter',
            label: 'Window adapting filter',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'Nearest Neighbor', label: 'Nearest Neighbor' },
              { value: 'Bilinear', label: 'Bilinear' },
              { value: 'Bicubic', label: 'Bicubic' },
              { value: 'Gaussian', label: 'Gaussian' },
              { value: 'ScaleForce', label: 'ScaleForce' },
              {
                value: 'AMD FidelityFX - Super Resolution',
                label: 'AMD FidelityFX - Super Resolution',
              },
              { value: 'NVIDIA', label: 'NVIDIA' },
              { value: 'Other', label: 'Other' },
              {
                value: 'AMD FidelityFX Super Resolution 2.0',
                label: 'AMD FidelityFX Super Resolution 2.0',
              },
            ],
            defaultValue: 'Bilinear',
          },
          {
            name: 'anti_aliasing_method',
            label: 'Anti-aliasing method',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'None', label: 'None' },
              { value: 'FXAA', label: 'FXAA' },
              { value: 'SMAA', label: 'SMAA' },
              { value: 'Other', label: 'Other' },
            ],
            defaultValue: 'None',
          },
          {
            name: 'anisotropic_filtering',
            label: 'Anisotropic filtering',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'Auto', label: 'Auto' },
              { value: 'Default', label: 'Default' },
              { value: '2x', label: '2x' },
              { value: '4x', label: '4x' },
              { value: '8x', label: '8x' },
              { value: '16x', label: '16x' },
            ],
            defaultValue: 'Default',
          },
          {
            name: 'disk_shader_cache',
            label: 'Disk shader cache',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: true,
          },
          {
            name: 'use_async_shaders',
            label: 'Use async shaders',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: false,
          },
          {
            name: 'use_reactive_flushing',
            label: 'Use reactive flushing',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: false,
          },
          {
            name: 'docked_mode',
            label: 'Docked Mode',
            type: CustomFieldType.BOOLEAN,
            isRequired: true,
            defaultValue: false,
          },
          {
            name: 'audio_output_engine',
            label: 'Audio output engine',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'Auto', label: 'Auto' },
              { value: 'oboe', label: 'oboe' },
              { value: 'cubeb', label: 'cubeb' },
              { value: 'Null', label: 'Null' },
            ],
            defaultValue: 'Auto',
          },
          {
            name: 'gpu_api',
            label: 'GPU API',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'Vulkan', label: 'Vulkan' },
              { value: 'OpenGL', label: 'OpenGL' },
              { value: 'Other', label: 'Other' },
            ],
            defaultValue: 'Vulkan',
          },
          {
            name: 'cpu_accuracy',
            label: 'CPU accuracy',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'Auto', label: 'Auto' },
              { value: 'Accurate', label: 'Accurate' },
              { value: 'Unsafe', label: 'Unsafe' },
              { value: 'Paranoid (Slow)', label: 'Paranoid (Slow)' },
            ],
            defaultValue: 'Auto',
          },
          {
            name: 'cpu_backend',
            label: 'CPU backend',
            type: CustomFieldType.SELECT,
            isRequired: true,
            options: [
              { value: 'Dynamic (Slow)', label: 'Dynamic (Slow)' },
              { value: 'Native code execution (NCE)', label: 'Native code execution (NCE)' },
            ],
            defaultValue: 'Native code execution (NCE)',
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
