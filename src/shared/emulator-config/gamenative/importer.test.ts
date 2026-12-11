import { describe, expect, it } from 'vitest'
import { importGameNativeConfig } from './importer'

const GLIBC_CONFIG = {
  screenSize: '1920x1080',
  graphicsDriver: 'turnip',
  graphicsDriverVersion: '25.2.0',
  graphicsDriverConfig: 'adrenotoolsTurnip=1,maxDeviceMemory=4096',
  dxwrapper: 'dxvk',
  dxwrapperConfig: 'version=async-1.10.3,maxDeviceMemory=0',
  audioDriver: 'pulseaudio',
  startupSelection: 1,
  box64Version: '0.3.6',
  box64Preset: 'COMPATIBILITY',
  envVars: 'ZINK_DESCRIPTORS=lazy MESA_SHADER_CACHE_DISABLE=false',
  execArgs: '-windowed',
  containerVariant: 'glibc',
  wineVersion: 'wine-9.2-x86_64',
  steamType: 'ultralight',
  emulator: 'FEXCore',
  fexcoreVersion: '2603',
  fexcorePreset: 'INTERMEDIATE',
  useSteamInput: false,
  enableXInput: true,
  enableDInput: true,
  dinputMapperType: 1,
}

function importAnswers(config: unknown, names: string[], options?: string[]) {
  return importGameNativeConfig(
    JSON.stringify(config),
    names.map((name) => ({
      id: name,
      name,
      label: name,
      parsedOptions: options?.map((value) => ({ value, label: value })),
    })),
  )
}

function importAnswer(config: unknown, name: string) {
  return importAnswers(config, [name]).values[0]?.value
}

describe('importGameNativeConfig', () => {
  it('reads every setting of a file', () => {
    const answers = {
      resolution: '1920x1080',
      graphics_driver: 'Turnip (Adreno)',
      dynamic_driver_version: '25.2.0',
      use_adrenotools_turnip: true,
      max_device_memory: '4096',
      dx_wrapper: 'DXVK',
      dxvk_version: 'async-1.10.3',
      dx_wrapper_config: 'version=async-1.10.3,maxDeviceMemory=0',
      audio_driver: 'pulse',
      startup_selection: 'Essential (Load only essential services)',
      box64_version: '0.3.6',
      box64_preset: 'compatibility',
      env_variables: 'ZINK_DESCRIPTORS=lazy MESA_SHADER_CACHE_DISABLE=false',
      exec_arguments: '-windowed',
      container_variant: 'glibc',
      wine_version: 'wine-9.2-x86_64',
      steam_type: 'ultra_light',
      fex_core_version: '2603',
      fex_core_preset: 'intermediate',
      '32_bit_emulator': 'box',
      '64_bit_emulator': 'box',
      use_steam_input: false,
      enable_x_input_api: true,
      enable_direct_input_api: true,
      direct_input_mapper_type: 'standard',
    }

    expect(importAnswers(GLIBC_CONFIG, Object.keys(answers))).toEqual({
      values: Object.entries(answers).map(([id, value]) => ({ id, value })),
      warnings: [],
    })
  })

  it.each([
    ['dxvk_version', { dxvkVersion: '1.10.3', dxwrapperConfig: 'async=1' }, '1.10.3'],
    ['audio_driver', { audioDriver: 'alsa' }, 'alsa'],
    ['startup_selection', { startupSelection: 0 }, 'Normal (Load all services)'],
    ['startup_selection', { startupSelection: 2 }, 'Aggressive (Stop services on startup)'],
    ['graphics_driver', { graphicsDriver: 'virgl' }, 'VirGL (Universal)'],
    ['graphics_driver', { graphicsDriver: 'wrapper-v2' }, 'Wrapper-v2'],
    ['direct_input_mapper_type', { dinputMapperType: 2 }, 'xinput_mapper'],
    ['wine_version', { wineVersion: 'proton-11.0-1-arm64ec-1' }, 'proton-11.0.-1-arm64ec-1'],
    ['fex_core_version', { fexcoreVersion: 2603 }, '2603'],
    ['use_adrenotools_turnip', { graphicsDriverConfig: 'adrenotoolsTurnip=0' }, false],
    ['use_adrenotools_turnip', { graphicsDriverConfig: 'vulkanVersion=1.3' }, true],
    ['max_device_memory', { graphicsDriverConfig: 'version=System;maxDeviceMemory=512' }, '512'],
  ])('reads %s from %j', (name, config, answer) => {
    expect(importAnswer(config, name)).toBe(answer)
  })

  it.each([
    [{ wineVersion: 'proton-9.0-arm64ec', emulator: 'FEXCore' }, 'fex', 'fex'],
    [{ wineVersion: 'proton-9.0-arm64ec', emulator: 'Box64' }, 'box', 'fex'],
    [{ wineVersion: 'proton-9.0-x86_64', emulator: 'FEXCore' }, 'box', 'box'],
    [{ containerVariant: 'glibc', emulator: 'FEXCore' }, 'box', 'box'],
    [{ wineVersion: 'wine-9.2-custom', emulator: 'FEXCore' }, 'box', 'box'],
  ])('reads both emulators from %j', (config, emulator32, emulator64) => {
    expect(importAnswer(config, '32_bit_emulator')).toBe(emulator32)
    expect(importAnswer(config, '64_bit_emulator')).toBe(emulator64)
  })

  it.each([
    ['System', 'Default System Driver'],
    ['Turnip Adreno Driver T26 (@Mr_Purple_666)', 'turnip_mrpurple_T26-toasted.adpkg.zip'],
    ['turnip26.0.0_R8', 'turnip26.0.0_R8'],
  ])('reads the bionic driver %s', (version, answer) => {
    const config = {
      containerVariant: 'bionic',
      graphicsDriverVersion: '25.2.0',
      graphicsDriverConfig: `vulkanVersion=1.3,version=${version}`,
    }
    expect(importAnswer(config, 'dynamic_driver_version')).toBe(answer)
  })

  it('recognizes a glibc container by its Wine build', () => {
    const config = { wineVersion: 'wine-9.2-x86_64', graphicsDriverVersion: '25.2.0' }
    expect(importAnswer(config, 'dynamic_driver_version')).toBe('25.2.0')
  })

  it('reads the container settings of an HTML5 game', () => {
    const config = { wine: { screenSize: '1280x720' }, html5: {} }
    expect(importAnswer(config, 'resolution')).toBe('1280x720')
  })

  it('warns about a value the form does not offer', () => {
    const config = { graphicsDriver: 'wrapper' }
    const result = importAnswers(config, ['graphics_driver'], ['Turnip (Adreno)'])
    expect(result).toEqual({
      values: [],
      warnings: ['graphics_driver: the form has no choice for "wrapper" from this file.'],
    })
  })

  it('answers "other" for an unknown version when the form offers it', () => {
    const config = { dxwrapperConfig: 'version=3.1.1-0' }
    const result = importAnswers(config, ['dxvk_version'], ['2.4.1', 'other'])
    expect(result).toEqual({ values: [{ id: 'dxvk_version', value: 'other' }], warnings: [] })
  })

  it('counts settings the file does not contain and ignores other fields', () => {
    const config = { envVars: '', graphicsDriver: null }
    const names = ['env_variables', 'graphics_driver', 'resolution', 'average_fps']
    expect(importAnswers(config, names)).toEqual({
      values: [],
      warnings: ['3 settings not found in this file. Check the answers we could not fill in.'],
    })
  })

  it.each([
    ['not valid json{', 'Failed to parse JSON configuration file.'],
    ['[]', 'Configuration file does not contain a valid JSON object.'],
    ['null', 'Configuration file does not contain a valid JSON object.'],
  ])('refuses %s', (raw, warning) => {
    expect(importGameNativeConfig(raw, [])).toEqual({ values: [], warnings: [warning] })
  })
})
