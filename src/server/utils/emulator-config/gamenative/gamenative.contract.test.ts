import { describe, expect, it } from 'vitest'
import { importGameNativeConfig } from '@/shared/emulator-config/gamenative/importer'
import { GAMENATIVE_FIELD_MAPPINGS } from '@/shared/emulator-config/gamenative/mapping'
import { exportGameNativeConfig } from './gamenative.converter'

type Answer = string | number | boolean

interface Contract {
  name: string
  key: string
  container?: 'glibc'
  values: [answer: Answer, inFile: Answer][]
}

function yesNo(name: string, key: string): Contract {
  return {
    name,
    key,
    values: [
      [true, true],
      [false, false],
    ],
  }
}

const CONTRACTS: Contract[] = [
  { name: 'resolution', key: 'screenSize', values: [['1280x720', '1280x720']] },
  {
    name: 'graphics_driver',
    key: 'graphicsDriver',
    container: 'glibc',
    values: [
      ['Vortek (Universal)', 'vortek'],
      ['Turnip (Adreno)', 'turnip'],
      ['VirGL (Universal)', 'virgl'],
      ['Adreno (Adreno)', 'adreno'],
      ['SD 8 Elite (SD 8 Elite)', 'sd-8-elite'],
    ],
  },
  {
    name: 'graphics_driver',
    key: 'graphicsDriver',
    values: [
      ['Wrapper', 'wrapper'],
      ['Wrapper-v2', 'wrapper-v2'],
      ['Wrapper-leegao', 'wrapper-leegao'],
      ['Wrapper-legacy', 'wrapper-legacy'],
    ],
  },
  {
    name: 'env_variables',
    key: 'envVars',
    values: [['DXVK_FRAME_RATE=60 ZINK_DEBUG=compact', 'DXVK_FRAME_RATE=60 ZINK_DEBUG=compact']],
  },
  {
    name: 'dx_wrapper',
    key: 'dxwrapper',
    values: [
      ['WineD3D', 'wined3d'],
      ['DXVK', 'dxvk'],
      ['VKD3D', 'vkd3d'],
      ['CNC DDraw', 'cnc-ddraw'],
    ],
  },
  {
    name: 'audio_driver',
    key: 'audioDriver',
    values: [
      ['alsa', 'alsa'],
      ['pulse', 'pulseaudio'],
    ],
  },
  { name: 'exec_arguments', key: 'execArgs', values: [['-windowed', '-windowed']] },
  {
    name: 'startup_selection',
    key: 'startupSelection',
    values: [
      ['Normal (Load all services)', 0],
      ['Essential (Load only essential services)', 1],
      ['Aggressive (Stop services on startup)', 2],
    ],
  },
  { name: 'box64_version', key: 'box64Version', values: [['0.3.6', '0.3.6']] },
  {
    name: 'box64_preset',
    key: 'box64Preset',
    values: [
      ['stability', 'STABILITY'],
      ['compatibility', 'COMPATIBILITY'],
      ['intermediate', 'INTERMEDIATE'],
      ['performance', 'PERFORMANCE'],
      ['unity', 'UNITY'],
      ['unity_mono_bleeding_edge', 'UNITY_MONO_BLEEDING_EDGE'],
      ['denuvo', 'DENUVO'],
    ],
  },
  {
    name: 'container_variant',
    key: 'containerVariant',
    values: [
      ['bionic', 'bionic'],
      ['glibc', 'glibc'],
    ],
  },
  {
    name: 'wine_version',
    key: 'wineVersion',
    values: [
      ['proton-9.0-x86_64', 'proton-9.0-x86_64'],
      ['proton-11.0.-1-arm64ec-1', 'proton-11.0-1-arm64ec-1'],
    ],
  },
  {
    name: '32_bit_emulator',
    key: 'emulator',
    values: [
      ['fex', 'FEXCore'],
      ['box', 'Box64'],
    ],
  },
  {
    name: 'steam_type',
    key: 'steamType',
    values: [
      ['normal', 'normal'],
      ['light', 'light'],
      ['ultra_light', 'ultralight'],
    ],
  },
  { name: 'fex_core_version', key: 'fexcoreVersion', values: [['2603', '2603']] },
  {
    name: 'fex_core_preset',
    key: 'fexcorePreset',
    values: [
      ['stability', 'STABILITY'],
      ['compatibility', 'COMPATIBILITY'],
      ['intermediate', 'INTERMEDIATE'],
      ['performance', 'PERFORMANCE'],
      ['extreme', 'EXTREME'],
      ['denuvo', 'DENUVO'],
    ],
  },
  yesNo('use_steam_input', 'useSteamInput'),
  yesNo('enable_x_input_api', 'enableXInput'),
  yesNo('enable_direct_input_api', 'enableDInput'),
  {
    name: 'direct_input_mapper_type',
    key: 'dinputMapperType',
    values: [
      ['standard', 1],
      ['xinput_mapper', 2],
    ],
  },
]

const CASES = CONTRACTS.flatMap((contract) =>
  contract.values.map(([answer, inFile]) => ({ ...contract, answer, inFile })),
)

describe('GameNative settings, as read by GameNative v1.4.2', () => {
  it.each(CASES)('writes $name "$answer" as $key=$inFile and reads it back', (testCase) => {
    const { name, key, container, answer, inFile } = testCase
    const config = exportGameNativeConfig(
      [
        ...(container
          ? [{ customFieldDefinition: { name: 'container_variant' }, value: container }]
          : []),
        { customFieldDefinition: { name }, value: answer },
      ],
      'launch',
    )

    expect(JSON.parse(config)).toEqual({
      ...(container && { containerVariant: container }),
      [key]: inFile,
    })
    expect(importGameNativeConfig(config, [{ id: name, name, label: name }])).toEqual({
      values: [{ id: name, value: answer }],
      warnings: [],
    })
  })

  it('covers every setting', () => {
    const names = new Set(CONTRACTS.map(({ name }) => name))
    expect([...names].sort()).toEqual([...GAMENATIVE_FIELD_MAPPINGS.keys()].sort())
  })
})
