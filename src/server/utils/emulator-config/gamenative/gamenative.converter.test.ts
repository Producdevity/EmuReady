import { describe, expect, it } from 'vitest'
import { importGameNativeConfig } from '@/shared/emulator-config/gamenative/importer'
import { exportGameNativeConfig, type GameNativeConfigTarget } from './gamenative.converter'
import type { Prisma } from '@orm/client'

const T26_DRIVER =
  '[Mr. Purple Turnip] turnip_mrpurple_T26-toasted.adpkg|||turnip_mrpurple_T26-toasted.adpkg.zip'

const REQUIRED_KEYS = {
  dxwrapper: 'dxvk',
  dxwrapperConfig: expect.stringMatching(/^version=2\.6\.1-gplasync,framerate=0,/),
  containerVariant: 'bionic',
  wineVersion: 'proton-9.0-arm64ec',
}

type Answers = Record<string, Prisma.JsonValue>

function exportText(answers: Answers, target: GameNativeConfigTarget): string {
  return exportGameNativeConfig(
    Object.entries(answers).map(([name, value]) => ({ customFieldDefinition: { name }, value })),
    target,
  )
}

function exportFile(answers: Answers) {
  return JSON.parse(exportText(answers, 'file'))
}

function exportLaunch(answers: Answers) {
  return JSON.parse(exportText(answers, 'launch'))
}

describe('GameNative answers', () => {
  it.each([
    ['resolution', '1280x720 (16:9)', 'screenSize', '1280x720'],
    ['resolution', '1280 x 720', 'screenSize', '1280x720'],
    ['resolution', '1080p', 'screenSize', '1920x1080'],
    ['dx_wrapper', 'WineD3D', 'dxwrapper', 'wined3d'],
    ['dx_wrapper', 'CNC DDraw', 'dxwrapper', 'cnc-ddraw'],
    ['audio_driver', 'pulse', 'audioDriver', 'pulseaudio'],
    ['audio_driver', 'PulseAudio', 'audioDriver', 'pulseaudio'],
    ['audio_driver', 'ALSA', 'audioDriver', 'alsa'],
    ['startup_selection', 'Normal (Load all services)', 'startupSelection', 0],
    ['startup_selection', 'Aggressive (Stop services on startup)', 'startupSelection', 2],
    ['box64_version', '0.4.2', 'box64Version', '0.4.2'],
    ['box64_preset', 'unity_mono_bleeding_edge', 'box64Preset', 'UNITY_MONO_BLEEDING_EDGE'],
    ['box64_preset', 'Compatibility', 'box64Preset', 'COMPATIBILITY'],
    ['fex_core_version', '2601-217d039-0', 'fexcoreVersion', '2601-217d039-0'],
    ['fex_core_preset', 'extreme', 'fexcorePreset', 'EXTREME'],
    ['wine_version', 'proton-11.0.-1-arm64ec-1', 'wineVersion', 'proton-11.0-1-arm64ec-1'],
    ['steam_type', 'ultra_light', 'steamType', 'ultralight'],
    ['32_bit_emulator', 'box', 'emulator', 'Box64'],
    ['direct_input_mapper_type', 'xinput_mapper', 'dinputMapperType', 2],
    ['enable_x_input_api', false, 'enableXInput', false],
    ['exec_arguments', '-dx11 ', 'execArgs', '-dx11'],
    ['exec_arguments', '/windowed', 'execArgs', '/windowed'],
  ])('writes %s "%s" as %s=%s', (name, answer, key, value) => {
    expect(exportLaunch({ [name]: answer })).toEqual({ [key]: value })
  })

  it.each([
    ['resolution', 'Native'],
    ['resolution', '__proto__'],
    ['dx_wrapper', 'Other'],
    ['audio_driver', 'other'],
    ['startup_selection', 'Other'],
    ['box64_version', '12'],
    ['box64_preset', 'Other/Custom'],
    ['fex_core_version', 'N/A'],
    ['dxvk_version', 'other'],
    ['dx_wrapper_config', 'Wrapper v2'],
    ['dx_wrapper_config', 'version='],
    ['dynamic_driver_version', 'N/A'],
    ['max_device_memory', ''],
    ['exec_arguments', '(none)'],
    ['env_variables', 'Default'],
    ['enable_x_input_api', null],
    ['average_fps', '60'],
  ])('leaves %s "%s" to GameNative', (name, answer) => {
    expect(exportLaunch({ [name]: answer })).toEqual({})
  })

  it.each([
    [
      'ZINK_DEBUG=compact,deck_emu  DXVK_FRAME_RATE=60',
      'ZINK_DEBUG=compact,deck_emu DXVK_FRAME_RATE=60',
    ],
    ['ZINK_DESCRIPTORS = lazy\nDXVK_FRAME_RATE = 60', 'ZINK_DESCRIPTORS=lazy DXVK_FRAME_RATE=60'],
    ['DXVK_FRAME_RATE=60 (to lock the fps to 60)', 'DXVK_FRAME_RATE=60'],
    ['#For 120fps: DXVK_FRAME_RATE = 120', 'DXVK_FRAME_RATE=120'],
    ['WINEDLLOVERRIDES="icu=n"', 'WINEDLLOVERRIDES=icu=n'],
    ['GAME_DIR=C:\\Program\\ Files', 'GAME_DIR=C:\\Program\\ Files'],
    ['GAME_DIR="Program Files"', 'GAME_DIR=Program\\ Files'],
    ['EMPTY= NEXT=1', 'EMPTY= NEXT=1'],
  ])('keeps the variables of "%s"', (answer, envVars) => {
    expect(exportLaunch({ env_variables: answer })).toEqual({ envVars })
  })
})

describe('GameNative file', () => {
  it('adds the keys GameNative refuses a file without', () => {
    expect(exportFile({})).toEqual(REQUIRED_KEYS)
    expect(exportFile({ resolution: '720p' })).toEqual({
      ...REQUIRED_KEYS,
      screenSize: '1280x720',
    })
  })

  it.each([
    [{ '64_bit_emulator': 'box' }, 'bionic', 'proton-9.0-x86_64'],
    [{ '64_bit_emulator': 'fex' }, 'bionic', 'proton-9.0-arm64ec'],
    [{ container_variant: 'glibc' }, 'glibc', 'wine-9.2-x86_64'],
    [{ wine_version: 'wine-9.2-x86_64' }, 'glibc', 'wine-9.2-x86_64'],
    [{ wine_version: 'proton-10.0-arm64ec' }, 'bionic', 'proton-10.0-arm64ec'],
  ])('derives the container of %j', (answers, containerVariant, wineVersion) => {
    expect(exportFile(answers)).toMatchObject({ containerVariant, wineVersion })
  })

  it('changes only the reported DXVK options', () => {
    const config = exportFile({
      dxvk_version: '2.7.1',
      dx_wrapper_config: 'async=0, gpuName=Custom',
    })
    expect(config.dxwrapperConfig).toBe(
      'version=2.7.1,framerate=0,maxDeviceMemory=0,async=0,asyncCache=0,vkd3dVersion=2.14.1,vkd3dLevel=12_1,ddrawrapper=none,csmt=3,gpuName=Custom,videoMemorySize=2048,strict_shader_math=1,OffscreenRenderingMode=fbo,renderer=gl',
    )
  })

  it('prefers the version of a pasted DXVK config', () => {
    const config = exportFile({
      dxvk_version: '2.7.1',
      dx_wrapper_config: 'version=1.10.3,async=1',
    })
    expect(config.dxwrapperConfig).toMatch(/^version=1\.10\.3,/)
  })

  it('ignores a pasted DXVK config without a version', () => {
    const config = exportFile({
      dxvk_version: '2.7.1',
      dx_wrapper_config: 'version=,async=1',
    })
    expect(config.dxwrapperConfig).toMatch(/^version=2\.7\.1,/)
  })
})

describe('GameNative launch settings', () => {
  it('contains only what the report answers', () => {
    expect(exportLaunch({})).toEqual({})
  })

  it('starts with the plain DXVK version, as GameNative adds the key itself', () => {
    expect(exportLaunch({ dxvk_version: '2.4.1-gplasync' }).dxwrapperConfig).toMatch(
      /^2\.4\.1-gplasync,framerate=0,/,
    )
  })
})

describe('GameNative graphics drivers', () => {
  it.each([
    [T26_DRIVER, 'Turnip Adreno Driver T26 (@Mr_Purple_666)'],
    ['[StevenMXZ] Turnip v26.2.0 R4|||Turnio_v26.2.0_R4.zip', 'Turnip v26.2.0 R4'],
    ['[Repo] Turnip R8|||turnip26.0.0_R8.adpkg.zip', 'turnip26.0.0_R8'],
    ['Default System Driver', 'System'],
    ['turnip 25.3.0', 'turnip 25.3.0'],
  ])('names "%s" as GameNative does', (answer, name) => {
    const config = exportFile({
      dynamic_driver_version: answer,
      graphics_driver: 'Turnip (Adreno)',
    })

    expect(config.graphicsDriverConfig).toContain(`vulkanVersion=1.3,version=${name},`)
    expect(config).not.toHaveProperty('graphicsDriver')
    expect(config).not.toHaveProperty('graphicsDriverVersion')
  })

  it.each([
    ['Turnip (Adreno) 25.2.0', 'turnip'],
    ['Vortek (Universal)', 'vortek'],
    ['VirGL (Universal)', 'virgl'],
    ['Adreno (Adreno)', 'adreno'],
    ['SD 8 Elite (SD 8 Elite)', 'sd-8-elite'],
    ['Wrapper-v2', undefined],
    ['System', undefined],
  ])('writes the glibc driver "%s"', (answer, graphicsDriver) => {
    const config = exportFile({
      container_variant: 'glibc',
      graphics_driver: answer,
      dynamic_driver_version: '25.2.0',
    })
    expect(config.graphicsDriver).toBe(graphicsDriver)
    expect(config.graphicsDriverVersion).toBe('25.2.0')
    expect(config).not.toHaveProperty('graphicsDriverConfig')
  })

  it.each(['Wrapper', 'Wrapper-v2', 'Wrapper-leegao', 'Wrapper-legacy'])(
    'writes the bionic driver "%s"',
    (answer) => {
      expect(exportFile({ graphics_driver: answer }).graphicsDriver).toBe(answer.toLowerCase())
    },
  )

  it('does not write an Adreno driver package into a glibc container', () => {
    const config = exportFile({ container_variant: 'glibc', dynamic_driver_version: T26_DRIVER })
    expect(config).not.toHaveProperty('graphicsDriverVersion')
  })

  it('writes the driver options into the same text', () => {
    const { graphicsDriverConfig } = exportFile({
      max_device_memory: '4096',
      use_adrenotools_turnip: false,
    })
    expect(graphicsDriverConfig).toContain('version=System,')
    expect(graphicsDriverConfig).toContain('maxDeviceMemory=4096,')
    expect(graphicsDriverConfig).toMatch(/,adrenotoolsTurnip=0$/)
  })
})

it('writes a file that imports as the same answers', () => {
  const answers = {
    resolution: '1280x720',
    container_variant: 'bionic',
    wine_version: 'proton-11.0.-1-arm64ec-1',
    '32_bit_emulator': 'fex',
    '64_bit_emulator': 'fex',
    dx_wrapper: 'DXVK',
    dxvk_version: '2.4.1-gplasync',
    audio_driver: 'pulse',
    startup_selection: 'Essential (Load only essential services)',
    box64_preset: 'unity',
    steam_type: 'ultra_light',
    max_device_memory: '2048',
    use_adrenotools_turnip: true,
    use_steam_input: false,
    dynamic_driver_version: 'Default System Driver',
  }
  const fields = Object.keys(answers).map((name) => ({ id: name, name, label: name }))

  expect(importGameNativeConfig(exportText(answers, 'file'), fields)).toEqual({
    values: Object.entries(answers).map(([id, value]) => ({ id, value })),
    warnings: [],
  })
})
