import { describe, it, expect } from 'vitest'
import { convertToEdenConfig, serializeEdenConfig, type EdenConfigInput } from './eden.converter'
import type { EdenConfigValue } from '@/shared/emulator-config/eden/types'

const DRIVER_FOLDER = '/storage/emulated/0/Android/data/dev.eden.eden_emulator/files/gpu_drivers'

function exportDriver(value: string, packageName?: string) {
  return convertToEdenConfig({
    packageName,
    customFieldValues: [{ customFieldDefinition: { name: 'dynamic_driver_version' }, value }],
  })
}

describe('Eden Converter', () => {
  describe('driver', () => {
    it.each([
      ['[MrPurple666/purple-turnip] turnip_T19.adpkg', 'turnip_T19.adpkg.zip'],
      ['turnip_v24.3.0_R9v2.adpkg', 'turnip_v24.3.0_R9v2.adpkg.zip'],
      ['TURNIP_V24.ADPKG', 'TURNIP_V24.ADPKG.zip'],
      ['[KIMCHI Turnip] Qualcomm v762.10|||turnip_v762.10.adpkg', 'turnip_v762.10.adpkg.zip'],
      ['[KIMCHI Turnip] Qualcomm v762.10|||turnip_v762.10.adpkg.zip', 'turnip_v762.10.adpkg.zip'],
      ['[StevenMXZ] Turnip v26.2.0 R4|||Turnio_v26.2.0_R4.zip', 'Turnio_v26.2.0_R4.zip'],
    ])('points Eden to the file of "%s"', (answer, file) => {
      const config = exportDriver(answer)

      expect(config.GpuDriver.driver_path).toEqual({
        use_global: false,
        default: false,
        value: `${DRIVER_FOLDER}/${file}`,
      })
      expect(serializeEdenConfig(config)).toContain(`driver_path=${DRIVER_FOLDER}/${file}`)
    })

    it.each([
      '',
      'N/A',
      'Default System Driver',
      'Stock',
      'turnip-driver',
      '[K11MCH1/AdrenoToolsDrivers] Qualcomm driver v762.10',
      '[KIMCHI Turnip] Qualcomm driver v762.10|||',
    ])('leaves the driver to Eden when "%s" names no file', (answer) => {
      const config = exportDriver(answer)

      expect(config.GpuDriver.driver_path).toEqual({ use_global: true, value: '' })
      expect(serializeEdenConfig(config)).not.toContain('driver_path=')
    })

    it('uses the folder of the installed Eden package', () => {
      const config = exportDriver('turnip.zip', 'dev.legacy.eden_emulator')
      expect(config.GpuDriver.driver_path.value).toBe(
        '/storage/emulated/0/Android/data/dev.legacy.eden_emulator/files/gpu_drivers/turnip.zip',
      )
    })
  })

  describe('Resolution Field Edge Cases', () => {
    it('should handle various resolution formats', () => {
      const testCases = [
        { input: '1x', expected: 3, description: 'Native resolution' },
        { input: 'Native', expected: 3, description: 'Native text' },
        { input: '2x', expected: 6, description: '2x multiplier' },
        { input: '0.5x', expected: 1, description: '0.5x multiplier' },
        { input: '4x', expected: 8, description: '4x multiplier' },
        { input: '3', expected: 7, description: '3x multiplier (no suffix)' },
        { input: '10', expected: 10, description: 'Raw enum index' },
        { input: '1.5x', expected: 5, description: '1.5x multiplier' },
        { input: '2.5 x', expected: 6, description: 'With space' },
        {
          input: 'invalid',
          expected: 3,
          description: 'Invalid defaults to native',
        },
        {
          input: '100x',
          expected: 12,
          description: 'Too high defaults to max',
        },
      ]

      testCases.forEach(({ input, expected }) => {
        const config = convertToEdenConfig({
          customFieldValues: [
            {
              customFieldDefinition: {
                name: 'rosolution', // Note the typo in the field name
              },
              value: input,
            },
          ],
        })

        expect(config.Renderer!.resolution_setup!.value).toBe(expected)
        expect(config.Renderer!.resolution_setup!.use_global).toBe(false)
      })
    })

    it.each(['', null])('leaves the resolution to Eden when the answer is %j', (value) => {
      const config = convertToEdenConfig({
        customFieldValues: [{ customFieldDefinition: { name: 'resolution' }, value }],
      })
      expect(config.Renderer.resolution_setup).not.toHaveProperty('use_global', false)
    })
  })

  describe('TEXT Field Type Detection', () => {
    it('should handle text fields with flexible input formats', () => {
      // Test with TEXT type fields that need smart detection
      const config = convertToEdenConfig({
        customFieldValues: [
          {
            customFieldDefinition: {
              name: 'rosolution',
            },
            value: '2X', // Mixed case
          },
        ],
      })

      expect(config.Renderer?.resolution_setup?.value).toBe(6)
    })
  })

  describe('convertToEdenConfig - Complete Example from EdenListingByIdExample.ts', () => {
    it('should convert all fields from the complete example listing', () => {
      // This is the exact data from notes/EdenListingByIdExample.ts
      const input: EdenConfigInput = {
        customFieldValues: [
          {
            customFieldDefinition: {
              name: 'accuracy_level',
            },
            value: 'Normal',
          },
          {
            customFieldDefinition: {
              name: 'anisotropic_filtering',
            },
            value: 'Default',
          },
          {
            customFieldDefinition: {
              name: 'anti_aliasing_method',
            },
            value: 'None',
          },
          {
            customFieldDefinition: {
              name: 'astc_recompression_method',
            },
            value: 'Uncompressed',
          },
          {
            customFieldDefinition: {
              name: 'audio_output_engine',
            },
            value: 'Auto',
          },
          {
            customFieldDefinition: {
              name: 'average_fps',
            },
            value: '30 to 60-ish',
          },
          {
            customFieldDefinition: {
              name: 'cpu_accuracy',
            },
            value: 'Auto',
          },
          {
            customFieldDefinition: {
              name: 'cpu_backend',
            },
            value: 'Native code execution (NCE)',
          },
          {
            customFieldDefinition: {
              name: 'descriptor_indexing',
            },
            value: false,
          },
          {
            customFieldDefinition: {
              name: 'disk_shader_cache',
            },
            value: true,
          },
          {
            customFieldDefinition: {
              name: 'docked_mode',
            },
            value: false,
          },
          {
            customFieldDefinition: {
              name: 'dynamic_driver_version',
            },
            value: '[MrPurple666/purple-turnip] turnip_mrpurple-T19-toasted.adpkg',
          },
          {
            customFieldDefinition: {
              name: 'emulator_version',
            },
            value: '0.0.3-rc2',
          },
          {
            customFieldDefinition: {
              name: 'enable_lru_cache',
            },
            value: false,
          },
          {
            customFieldDefinition: {
              name: 'enhanced_frame_pacing',
            },
            value: true,
          },
          {
            customFieldDefinition: {
              name: 'extended_dynamic_state',
            },
            value: '0',
          },
          {
            customFieldDefinition: {
              name: 'fast_cpu_time',
            },
            value: false,
          },
          {
            customFieldDefinition: {
              name: 'game_version',
            },
            value: '1.3.0',
          },
          {
            customFieldDefinition: {
              name: 'gpu_api',
            },
            value: 'Vulkan',
          },
          {
            customFieldDefinition: {
              name: 'media_url',
            },
            value: '',
          },
          {
            customFieldDefinition: {
              name: 'nvdec_emulation',
            },
            value: 'CPU',
          },
          {
            customFieldDefinition: {
              name: 'optimize_spirv_output',
            },
            value: 'On Load',
          },
          {
            customFieldDefinition: {
              name: 'provoking_vertex',
            },
            value: false,
          },
          {
            customFieldDefinition: {
              name: 'rosolution',
            },
            value: '1280x720',
          },
          {
            customFieldDefinition: {
              name: 'synchronize_core_speed',
            },
            value: false,
          },
          {
            customFieldDefinition: {
              name: 'use_async_shaders',
            },
            value: true,
          },
          {
            customFieldDefinition: {
              name: 'use_fast_gpu_time',
            },
            value: false,
          },
          {
            customFieldDefinition: {
              name: 'use_reactive_flushing',
            },
            value: false,
          },
          {
            customFieldDefinition: {
              name: 'vram_usage_mode',
            },
            value: 'Conservative',
          },
          {
            customFieldDefinition: {
              name: 'vsync_mode',
            },
            value: 'FIFO (On)',
          },
          {
            customFieldDefinition: {
              name: 'window_adapting_filter',
            },
            value: 'Bilinear',
          },
          {
            customFieldDefinition: {
              name: 'youtube',
            },
            value: '',
          },
        ],
      }

      const config = convertToEdenConfig(input)

      // Test all mapped fields - using proper numeric types
      expect(config.Renderer?.gpu_accuracy?.value).toBe(0) // Normal
      expect(config.Renderer?.max_anisotropy?.value).toBe(1) // Default
      expect(config.Renderer?.anti_aliasing?.value).toBe(0) // None
      expect(config.Renderer?.astc_recompression?.value).toBe(0) // Uncompressed
      expect(config.Audio?.output_engine?.value).toBe(0) // Auto
      expect(config.Cpu?.cpu_accuracy?.value).toBe(0) // Auto
      expect(config.Cpu?.cpu_backend?.value).toBe(1) // NCE
      expect(config.Renderer?.descriptor_indexing?.value).toBe(false)
      expect(config.Renderer?.use_disk_shader_cache?.value).toBe(true)
      expect(config.System?.use_docked_mode?.value).toBe(0) // Handheld
      expect(config.GpuDriver?.driver_path?.value).toBe(
        '/storage/emulated/0/Android/data/dev.eden.eden_emulator/files/gpu_drivers/turnip_mrpurple-T19-toasted.adpkg.zip',
      )
      expect(config.System?.use_lru_cache?.value).toBe(false)
      expect(config.Renderer?.dyna_state?.value).toBe(0)
      expect(config.Cpu?.use_fast_cpu_time?.value).toBe(false)
      expect(config.Cpu?.fast_cpu_time?.value).toBe(0)
      expect(config.Renderer?.backend?.value).toBe(1) // Vulkan
      expect(config.Renderer?.nvdec_emulation?.value).toBe(1) // CPU
      expect(config.Renderer?.optimize_spirv_output?.value).toBe(1) // On Load
      expect(config.Renderer?.provoking_vertex?.value).toBe(false)
      // Pixel-size labels default to native resolution.
      expect(config.Renderer?.resolution_setup?.value).toBe(3)
      expect(config.Core?.sync_core_speed?.value).toBe(false)
      expect(config.Renderer?.use_asynchronous_shaders?.value).toBe(true)
      expect(config.Renderer?.use_fast_gpu_time?.value).toBe(false)
      expect(config.Renderer?.fast_gpu_time?.value).toBe(0)
      expect(config.Renderer?.use_reactive_flushing?.value).toBe(false)
      expect(config.Renderer?.frame_interpolation?.value).toBe(true)
      expect(config.Renderer?.frame_interpolation?.use_global).toBe(false)
      expect(config.Renderer?.vram_usage_mode?.value).toBe(0) // Conservative
      expect(config.Renderer?.use_vsync?.value).toBe(2) // FIFO
      expect(config.Renderer?.scaling_filter?.value).toBe(1) // Bilinear

      // Verify informational fields don't affect config
      // average_fps, emulator_version, game_version, media_url, youtube should be ignored
      // Check that defaults remain for fields that should not be affected
      expect(config.Core!.use_multi_core!.use_global).toBe(true)
    })
  })

  describe('convertToEdenConfig - Boolean Fields', () => {
    const booleanTestCases = [
      {
        field: 'disk_shader_cache',
        key: 'use_disk_shader_cache',
        section: 'Renderer',
      },
      {
        field: 'use_async_shaders',
        key: 'use_asynchronous_shaders',
        section: 'Renderer',
      },
      {
        field: 'use_reactive_flushing',
        key: 'use_reactive_flushing',
        section: 'Renderer',
      },
      { field: 'limit_speed', key: 'use_speed_limit', section: 'Core' },
      { field: 'enable_lru_cache', key: 'use_lru_cache', section: 'System' },
      {
        field: 'descriptor_indexing',
        key: 'descriptor_indexing',
        section: 'Renderer',
      },
      {
        field: 'provoking_vertex',
        key: 'provoking_vertex',
        section: 'Renderer',
      },
      {
        field: 'synchronize_core_speed',
        key: 'sync_core_speed',
        section: 'Core',
      },
      { field: 'fast_cpu_time', key: 'use_fast_cpu_time', section: 'Cpu' },
      {
        field: 'use_fast_gpu_time',
        key: 'use_fast_gpu_time',
        section: 'Renderer',
      },
      {
        field: 'enhanced_frame_pacing',
        key: 'frame_interpolation',
        section: 'Renderer',
      },
    ]

    booleanTestCases.forEach(({ field, key, section }) => {
      it(`should convert ${field} true to 'true' string`, () => {
        const input: EdenConfigInput = {
          customFieldValues: [
            {
              customFieldDefinition: {
                name: field,
              },
              value: true,
            },
          ],
        }

        const config = convertToEdenConfig(input)
        const configSection = config[section as keyof typeof config]
        if (configSection && typeof configSection === 'object' && key in configSection) {
          const configValue = (configSection as Record<string, EdenConfigValue>)[key]
          expect(configValue?.value).toBe(true)
          expect(configValue?.use_global).toBe(false)
        } else {
          throw new Error(`Config section ${section} or key ${key} not found`)
        }
      })

      it(`should convert ${field} false to 'false' string`, () => {
        const input: EdenConfigInput = {
          customFieldValues: [
            {
              customFieldDefinition: {
                name: field,
              },
              value: false,
            },
          ],
        }

        const config = convertToEdenConfig(input)
        const configSection = config[section as keyof typeof config]
        if (configSection && typeof configSection === 'object' && key in configSection) {
          const configValue = (configSection as Record<string, EdenConfigValue>)[key]
          expect(configValue?.value).toBe(false)
          expect(configValue?.use_global).toBe(false)
        } else {
          throw new Error(`Config section ${section} or key ${key} not found`)
        }
      })
    })
  })

  describe('convertToEdenConfig - Range Values', () => {
    it('should handle extended dynamic state range values', () => {
      const testCases = ['0', '1', '2', '3']

      testCases.forEach((value) => {
        const config = convertToEdenConfig({
          customFieldValues: [
            {
              customFieldDefinition: {
                name: 'extended_dynamic_state',
              },
              value,
            },
          ],
        })
        expect(config.Renderer?.dyna_state?.value).toBe(Number(value))
      })
    })

    it('should handle numeric range values', () => {
      const config = convertToEdenConfig({
        customFieldValues: [
          {
            customFieldDefinition: {
              name: 'extended_dynamic_state',
            },
            value: 2,
          },
        ],
      })
      expect(config.Renderer?.dyna_state?.value).toBe(2)
    })

    it('should fall back to defaults when value is outside supported range', () => {
      const config = convertToEdenConfig({
        customFieldValues: [
          {
            customFieldDefinition: {
              name: 'extended_dynamic_state',
            },
            value: '9',
          },
        ],
      })
      expect(config.Renderer?.dyna_state?.value).toBe(3)
    })
  })

  describe('convertToEdenConfig - Special Cases', () => {
    it('should handle fast_cpu_time affecting multiple fields', () => {
      const testCases = [true, false]

      testCases.forEach((value) => {
        const config = convertToEdenConfig({
          customFieldValues: [
            {
              customFieldDefinition: {
                name: 'fast_cpu_time',
              },
              value,
            },
          ],
        })

        expect(config.Cpu?.use_fast_cpu_time?.value).toBe(value)
        expect(config.Cpu?.fast_cpu_time?.value).toBe(value ? 1 : 0)
        expect(config.Cpu?.use_fast_cpu_time?.use_global).toBe(false)
        expect(config.Cpu?.fast_cpu_time?.use_global).toBe(false)
      })
    })

    it('should handle use_fast_gpu_time affecting multiple fields', () => {
      const testCases = [true, false]

      testCases.forEach((value) => {
        const config = convertToEdenConfig({
          customFieldValues: [
            {
              customFieldDefinition: {
                name: 'use_fast_gpu_time',
              },
              value,
            },
          ],
        })

        expect(config.Renderer?.use_fast_gpu_time?.value).toBe(value)
        expect(config.Renderer?.fast_gpu_time?.value).toBe(value ? 1 : 0)
        expect(config.Renderer?.use_fast_gpu_time?.use_global).toBe(false)
        expect(config.Renderer?.fast_gpu_time?.use_global).toBe(false)
      })
    })

    it('should transform resolution values correctly', () => {
      const testCases = [
        { input: '1280x720', expected: 3 }, // Not a multiplier, defaults to native
        { input: '1920x1080', expected: 3 }, // Not a multiplier, defaults to native
        { input: '1X (720p/1080p)', expected: 3 }, // 1x = native
        { input: '2X (1440p/4K)', expected: 6 }, // 2x multiplier
        { input: 'Native', expected: 3 }, // Native = 1x
      ]

      testCases.forEach(({ input, expected }) => {
        const config = convertToEdenConfig({
          customFieldValues: [
            {
              customFieldDefinition: {
                name: 'rosolution', // Note the typo
              },
              value: input,
            },
          ],
        })
        expect(config.Renderer!.resolution_setup!.value).toBe(expected)
      })
    })
  })

  describe('convertToEdenConfig - Ignored Fields', () => {
    it('should ignore informational fields', () => {
      const input: EdenConfigInput = {
        customFieldValues: [
          {
            customFieldDefinition: {
              name: 'emulator_version',
            },
            value: '0.0.3-rc2',
          },
          {
            customFieldDefinition: {
              name: 'game_version',
            },
            value: '1.3.0',
          },
          {
            customFieldDefinition: {
              name: 'average_fps',
            },
            value: '30 to 60-ish',
          },
          {
            customFieldDefinition: {
              name: 'media_url',
            },
            value: 'https://example.com/screenshot.png',
          },
          {
            customFieldDefinition: {
              name: 'youtube',
            },
            value: 'https://youtube.com/watch?v=123',
          },
        ],
      }

      const config = convertToEdenConfig(input)

      // These fields should not affect any config values
      // Check that defaults remain unchanged
      expect(config.Core!.use_multi_core!.use_global).toBe(true)
      expect(config.Core!.use_multi_core!.value).toBe(true)
      expect(config.Renderer!.shader_backend!.use_global).toBe(true)
      expect(config.Renderer!.shader_backend!.value).toBe(2)

      const settings = Object.values(config).flatMap((section) => Object.values(section))
      expect(settings.every((setting) => setting.use_global)).toBe(true)
    })

    it('should handle unknown fields gracefully', () => {
      const input: EdenConfigInput = {
        customFieldValues: [
          {
            customFieldDefinition: {
              name: 'unknown_field_1',
            },
            value: 'some value',
          },
          {
            customFieldDefinition: {
              name: 'new_feature_flag',
            },
            value: true,
          },
        ],
      }

      const config = convertToEdenConfig(input)

      // Should not crash and should return default config
      expect(config).toBeDefined()
      expect(config.Core!.use_multi_core!.use_global).toBe(true)
    })
  })

  describe('convertToEdenConfig - Default Values', () => {
    it('should maintain all default values when no custom fields provided', () => {
      const input: EdenConfigInput = {
        customFieldValues: [],
      }

      const config = convertToEdenConfig(input)

      // Check key defaults - using proper types
      expect(config.Controls?.vibration_enabled?.value).toBe(true)
      expect(config.Controls?.vibration_enabled?.use_global).toBe(true)

      expect(config.Core?.use_multi_core?.value).toBe(true)
      expect(config.Core?.use_multi_core?.use_global).toBe(true)

      expect(config.Cpu?.cpu_backend?.value).toBe(0) // Dynarmic
      expect(config.Cpu?.cpu_backend?.use_global).toBe(true)

      expect(config.Renderer?.backend?.value).toBe(1) // Vulkan
      expect(config.Renderer?.backend?.use_global).toBe(true)

      expect(config.Audio?.output_engine?.value).toBe(0) // Auto
      expect(config.Audio?.output_engine?.use_global).toBe(true)

      expect(config.System?.use_docked_mode?.value).toBe(1) // Docked
      expect(config.System?.use_docked_mode?.use_global).toBe(true)
    })

    it('should override only specified fields and keep others as default', () => {
      const input: EdenConfigInput = {
        customFieldValues: [
          {
            customFieldDefinition: {
              name: 'gpu_api',
            },
            value: 'OpenGL',
          },
        ],
      }

      const config = convertToEdenConfig(input)

      // Changed field
      expect(config.Renderer?.backend?.value).toBe(0) // OpenGL
      expect(config.Renderer?.backend?.use_global).toBe(false)

      // Unchanged fields should remain default
      expect(config.Core?.use_multi_core?.value).toBe(true)
      expect(config.Core?.use_multi_core?.use_global).toBe(true)

      expect(config.Cpu?.cpu_backend?.value).toBe(0) // Default value
      expect(config.Cpu?.cpu_backend?.use_global).toBe(true)
    })
  })

  describe('serializeEdenConfig', () => {
    it('should serialize complete config to proper .ini format', () => {
      const input: EdenConfigInput = {
        customFieldValues: [
          {
            customFieldDefinition: {
              name: 'use_async_shaders',
            },
            value: true,
          },
          {
            customFieldDefinition: {
              name: 'vsync_mode',
            },
            value: 'FIFO (On)',
          },
        ],
      }

      const config = convertToEdenConfig(input)
      const serialized = serializeEdenConfig(config)

      // Check format structure
      expect(serialized).toContain('[Controls]')
      expect(serialized).toContain('[Core]')
      expect(serialized).toContain('[Cpu]')
      expect(serialized).toContain('[Linux]')
      expect(serialized).toContain('[Renderer]')
      expect(serialized).toContain('[Audio]')
      expect(serialized).toContain('[System]')
      expect(serialized).toContain('[GpuDriver]')

      // Check that custom values are written correctly
      expect(serialized).toContain('use_asynchronous_shaders\\use_global=false')
      expect(serialized).toContain('use_asynchronous_shaders\\default=false')
      expect(serialized).toContain('use_asynchronous_shaders=true')

      expect(serialized).toContain('use_vsync\\use_global=false')
      expect(serialized).toContain('use_vsync\\default=false')
      expect(serialized).toContain('use_vsync=2')

      // Check that global values only have use_global line
      expect(serialized).toContain('use_multi_core\\use_global=true')
      expect(serialized).not.toContain('use_multi_core\\default')
      expect(serialized).not.toContain(/^use_multi_core=/m)

      // Check section separators (double newlines)
      const lines = serialized.split('\n')
      const coreIndex = lines.indexOf('[Core]')
      expect(lines[coreIndex - 1]).toBe('')
      expect(lines[coreIndex - 2]).toBe('')
    })

    it('should handle empty sections correctly', () => {
      const input: EdenConfigInput = {
        customFieldValues: [],
      }

      const config = convertToEdenConfig(input)
      const serialized = serializeEdenConfig(config)

      // All sections should be present even with defaults
      expect(serialized).toContain('[Controls]')
      expect(serialized).toContain('[Linux]')

      // All values should be global (use_global=true)
      const useGlobalLines = serialized.match(/\\use_global=true/g)
      expect(useGlobalLines).toBeTruthy()
      expect(useGlobalLines!.length).toBeGreaterThan(50) // Many default settings

      // No custom values should be present
      const customValueLines = serialized.match(/\\use_global=false/g)
      expect(customValueLines).toBeNull()
    })
  })
})
