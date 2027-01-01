import { describe, it, expect } from 'vitest'
import { convertToEdenConfig, serializeEdenConfig } from './eden.converter'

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

  it('keeps the whole file at the defaults of Eden for fields that are no setting', () => {
    const fields = ['emulator_version', 'game_version', 'average_fps', 'media_url', 'unknown_field']
    const config = convertToEdenConfig({
      customFieldValues: fields.map((name) => ({
        customFieldDefinition: { name },
        value: '30 to 60-ish',
      })),
    })

    expect(config).toEqual(convertToEdenConfig({ customFieldValues: [] }))
    const settings = Object.values(config).flatMap((section) => Object.values(section))
    expect(settings.every((setting) => setting.use_global)).toBe(true)
  })

  it('writes the answers as own settings and leaves the others to Eden', () => {
    const serialized = serializeEdenConfig(
      convertToEdenConfig({
        customFieldValues: [
          { customFieldDefinition: { name: 'use_async_shaders' }, value: true },
          { customFieldDefinition: { name: 'vsync_mode' }, value: 'FIFO (On)' },
        ],
      }),
    )
    const lines = serialized.split('\n')

    expect(lines.filter((line) => line.startsWith('['))).toEqual(
      expect.arrayContaining(
        ['Controls', 'Core', 'Cpu', 'Linux', 'Renderer', 'Audio', 'System', 'GpuDriver'].map(
          (section) => `[${section}]`,
        ),
      ),
    )
    expect(lines).toEqual(
      expect.arrayContaining([
        'use_asynchronous_shaders\\use_global=false',
        'use_asynchronous_shaders\\default=false',
        'use_asynchronous_shaders=true',
        'use_vsync\\use_global=false',
        'use_vsync\\default=false',
        'use_vsync=2',
        'use_multi_core\\use_global=true',
        'use_multi_core=true',
      ]),
    )
    expect(serialized).not.toContain('use_multi_core\\default')
  })
})
