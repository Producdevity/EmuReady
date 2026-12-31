import { describe, expect, it } from 'vitest'
import { importAzaharConfig } from '@/shared/emulator-config/azahar/importer'
import { AZAHAR_FIELD_MAPPINGS } from '@/shared/emulator-config/azahar/mapping'
import { exportAzaharConfig } from './azahar.converter'

type Answer = string | number | boolean

interface Contract {
  name: string
  section: string
  key: string
  values: [answer: Answer, inFile: Answer][]
}

function yesNo(name: string, section: string, key: string): Contract {
  return {
    name,
    section,
    key,
    values: [
      [true, true],
      [false, false],
    ],
  }
}

const CONTRACTS: Contract[] = [
  yesNo('cpu_jit', 'Core', 'use_cpu_jit'),
  {
    name: 'cpu_clock_speed',
    section: 'Core',
    key: 'cpu_clock_percentage',
    values: [
      [25, 25],
      [400, 400],
    ],
  },
  yesNo('new_3ds_mode', 'System', 'is_new_3ds'),
  yesNo('use_lle_applets', 'System', 'lle_applets'),
  {
    name: 'region',
    section: 'System',
    key: 'region_value',
    values: [
      ['Auto-Select', -1],
      ['JPN', 0],
      ['USA', 1],
      ['EUR', 2],
      ['AUS', 3],
      ['CHN', 4],
      ['KOR', 5],
      ['TWN', 6],
    ],
  },
  yesNo('limit_speed', 'Renderer', 'use_frame_limit'),
  {
    name: 'limit_speed_percent',
    section: 'Renderer',
    key: 'frame_limit',
    values: [
      [1, 1],
      [200, 200],
    ],
  },
  {
    name: 'graphics_api',
    section: 'Renderer',
    key: 'graphics_api',
    values: [
      ['Software', 0],
      ['OpenGLES', 1],
      ['Vulkan', 2],
    ],
  },
  yesNo('enable_spiri_v_shader_generation', 'Renderer', 'spirv_shader_gen'),
  yesNo('disable_spir_v_optimizer', 'Renderer', 'disable_spirv_optimizer'),
  yesNo('enable_async_shader_compilation', 'Renderer', 'async_shader_compilation'),
  yesNo('enable_async_shader_complication', 'Renderer', 'async_shader_compilation'),
  {
    name: 'internal_resolution',
    section: 'Renderer',
    key: 'resolution_factor',
    values: [
      ['auto', 0],
      ['native', 1],
      ['2', 2],
      ['10', 10],
      ['18', 18],
    ],
  },
  yesNo('linear_filtering', 'Renderer', 'filter_mode'),
  yesNo('accurate_multiplication', 'Renderer', 'shaders_accurate_mul'),
  yesNo('disk_shader_cache', 'Renderer', 'use_disk_shader_cache'),
  {
    name: 'texture_filter',
    section: 'Renderer',
    key: 'texture_filter',
    values: [
      ['None', 0],
      ['Anime4K', 1],
      ['Bicubic', 2],
      ['ScaleForce', 3],
      ['xBRZ', 4],
      ['MMPX', 5],
    ],
  },
  {
    name: 'texture_sampling',
    section: 'Renderer',
    key: 'texture_sampling',
    values: [
      ['Game Controlled', 0],
      ['Nearest Neighbor', 1],
      ['Linear', 2],
    ],
  },
  {
    name: 'delay_game_render_thread',
    section: 'Renderer',
    key: 'delay_game_render_thread_us',
    values: [
      [1, 100],
      [100, 10000],
    ],
  },
  {
    name: 'stereoscopic_3d_mode',
    section: 'Renderer',
    key: 'render_3d',
    values: [
      ['Off', 0],
      ['Side by Side', 1],
      ['Side by Side Full Width', 2],
      ['Anaglyph', 3],
      ['Interlaced', 4],
      ['Reverse Interlaced', 5],
      ['Cardboard VR', 6],
    ],
  },
  yesNo('enable_hardware_shader', 'Renderer', 'use_hw_shader'),
  yesNo('enable_vsync', 'Renderer', 'use_vsync'),
  yesNo('enable_shader_jit', 'Renderer', 'use_shader_jit'),
  yesNo('simulate_3ds_gpu_timings', 'Renderer', 'simulate_3ds_gpu_timings'),
  yesNo('skip_presenting_duplicate_frames', 'Renderer', 'use_skip_duplicate_frames'),
  yesNo('limit_frames_ahead_of_gpu', 'Renderer', 'use_limit_frames_ahead_of_gpu'),
  yesNo('custom_textures', 'Utility', 'custom_textures'),
  yesNo('audio_stretching', 'Audio', 'enable_audio_stretching'),
  yesNo('enable_realtime_audio', 'Audio', 'enable_realtime_audio'),
  {
    name: 'layout_option',
    section: 'Layout',
    key: 'layout_option',
    values: [
      ['Default', 0],
      ['Single Screen', 1],
      ['Large Screen', 2],
      ['Side by Side', 3],
      ['Hybrid Screen', 4],
      ['Custom Layout', 5],
    ],
  },
  yesNo('swap_screen', 'Layout', 'swap_screen'),
  yesNo('upright_screen', 'Layout', 'upright_screen'),
  yesNo('delay_start_with_lle_modules', 'Debugging', 'delay_start_for_lle_modules'),
]

const CASES = CONTRACTS.flatMap((contract) =>
  contract.values.map(([answer, inFile]) => ({ ...contract, answer, inFile })),
)

describe('Azahar settings, as read by Azahar 2127', () => {
  it.each(CASES)('writes $name "$answer" as $key=$inFile and reads it back', (testCase) => {
    const { name, section, key, answer, inFile } = testCase
    const ini = exportAzaharConfig([{ customFieldDefinition: { name }, value: answer }])

    expect(ini).toBe(`[${section}]\n${key}=${inFile}`)
    expect(importAzaharConfig(ini, [{ id: name, name, label: name }])).toEqual({
      values: [{ id: name, value: answer }],
      warnings: [],
    })
  })

  it('covers every setting', () => {
    expect(CONTRACTS.map(({ name }) => name).sort()).toEqual(
      [...AZAHAR_FIELD_MAPPINGS.keys()].sort(),
    )
  })
})
