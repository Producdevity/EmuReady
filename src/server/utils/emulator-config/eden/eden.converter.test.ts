import { describe, it, expect } from 'vitest'
import { convertToEdenConfig, serializeEdenConfig, type EdenConfigInput } from './eden.converter'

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

    it('does not let a file name add a line to the settings', () => {
      const serialized = serializeEdenConfig(exportDriver('Turnip|||a\r\nuse_vsync=9\r\n.zip'))
      expect(serialized).toContain(`driver_path=${DRIVER_FOLDER}/ause_vsync=9.zip`)
    })

    it('uses the folder of the installed Eden package', () => {
      const config = exportDriver('turnip.zip', 'dev.legacy.eden_emulator')
      expect(config.GpuDriver.driver_path.value).toBe(
        '/storage/emulated/0/Android/data/dev.legacy.eden_emulator/files/gpu_drivers/turnip.zip',
      )
    })
  })

  describe('Resolution Field Edge Cases', () => {
    it.each(['', null])('leaves the resolution to Eden when the answer is %j', (value) => {
      const config = convertToEdenConfig({
        customFieldValues: [{ customFieldDefinition: { name: 'resolution' }, value }],
      })
      expect(config.Renderer.resolution_setup).not.toHaveProperty('use_global', false)
    })
  })

  describe('convertToEdenConfig - Range Values', () => {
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
    it.each([
      ['fast_cpu_time', true, 'use_fast_cpu_time'],
      ['fast_cpu_time', false, 'use_fast_cpu_time'],
      ['use_fast_gpu_time', true, 'use_fast_gpu_time'],
      ['use_fast_gpu_time', false, 'use_fast_gpu_time'],
    ])('replaces the global setting for %s "%s" in the file', (name, value, key) => {
      const serialized = serializeEdenConfig(
        convertToEdenConfig({ customFieldValues: [{ customFieldDefinition: { name }, value }] }),
      )
      expect(serialized.split('\n')).toEqual(
        expect.arrayContaining([`${key}\\use_global=false`, `${key}=${value}`]),
      )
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

      expect(config).toEqual(convertToEdenConfig({ customFieldValues: [] }))
    })
  })

  describe('convertToEdenConfig - Default Values', () => {
    it('should maintain all default values when no custom fields provided', () => {
      const input: EdenConfigInput = {
        customFieldValues: [],
      }

      const config = convertToEdenConfig(input)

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

      expect(config.Renderer?.backend?.value).toBe(0) // OpenGL
      expect(config.Renderer?.backend?.use_global).toBe(false)

      expect(config.Core?.use_multi_core?.value).toBe(true)
      expect(config.Core?.use_multi_core?.use_global).toBe(true)

      expect(config.Cpu?.cpu_backend?.value).toBe(0)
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

      expect(serialized).toContain('[Controls]')
      expect(serialized).toContain('[Core]')
      expect(serialized).toContain('[Cpu]')
      expect(serialized).toContain('[Linux]')
      expect(serialized).toContain('[Renderer]')
      expect(serialized).toContain('[Audio]')
      expect(serialized).toContain('[System]')
      expect(serialized).toContain('[GpuDriver]')

      expect(serialized).toContain('use_asynchronous_shaders\\use_global=false')
      expect(serialized).toContain('use_asynchronous_shaders\\default=false')
      expect(serialized).toContain('use_asynchronous_shaders=true')

      expect(serialized).toContain('use_vsync\\use_global=false')
      expect(serialized).toContain('use_vsync\\default=false')
      expect(serialized).toContain('use_vsync=2')

      expect(serialized).toContain('use_multi_core\\use_global=true')
      expect(serialized).not.toContain('use_multi_core\\default')
      expect(serialized).toMatch(/^use_multi_core=true$/m)

      const lines = serialized.split('\n')
      const coreIndex = lines.indexOf('[Core]')
      expect(lines[coreIndex - 1]).toBe('')
      expect(lines[coreIndex - 2]).toBe('')
    })
  })
})
