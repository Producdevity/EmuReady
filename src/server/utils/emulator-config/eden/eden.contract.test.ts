import { describe, expect, it } from 'vitest'
import { parseEdenConfigFromIni } from '@/shared/emulator-config/eden/parser'
import { type CustomFieldImportDefinition } from '@/shared/emulator-config/types'
import { CustomFieldType } from '@orm'
import { convertToEdenConfig, serializeEdenConfig } from './eden.converter'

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
  {
    name: 'cpu_backend',
    section: 'Cpu',
    key: 'cpu_backend',
    values: [
      ['Dynamic (Slow)', 0],
      ['Native code execution (NCE)', 1],
    ],
  },
  {
    name: 'cpu_accuracy',
    section: 'Cpu',
    key: 'cpu_accuracy',
    values: [
      ['Auto', 0],
      ['Accurate', 1],
      ['Unsafe', 2],
      ['Paranoid (Slow)', 3],
    ],
  },
  {
    name: 'gpu_api',
    section: 'Renderer',
    key: 'backend',
    values: [
      ['OpenGL', 0],
      ['Vulkan', 1],
    ],
  },
  {
    name: 'accuracy_level',
    section: 'Renderer',
    key: 'gpu_accuracy',
    values: [
      ['Normal', 0],
      ['High', 1],
      ['Extreme (Slow)', 2],
    ],
  },
  {
    name: 'anisotropic_filtering',
    section: 'Renderer',
    key: 'max_anisotropy',
    values: [
      ['Auto', 0],
      ['Default', 1],
      ['2x', 2],
      ['4x', 3],
      ['8x', 4],
      ['16x', 5],
    ],
  },
  {
    name: 'anti_aliasing_method',
    section: 'Renderer',
    key: 'anti_aliasing',
    values: [
      ['None', 0],
      ['FXAA', 1],
      ['SMAA', 2],
    ],
  },
  {
    name: 'window_adapting_filter',
    section: 'Renderer',
    key: 'scaling_filter',
    values: [
      ['Nearest Neighbor', 0],
      ['Bilinear', 1],
      ['Bicubic', 2],
      ['Gaussian', 3],
      ['ScaleForce', 5],
      ['AMD FidelityFX - Super Resolution', 6],
    ],
  },
  {
    name: 'vsync_mode',
    section: 'Renderer',
    key: 'use_vsync',
    values: [
      ['Immediate (Off)', 0],
      ['Mailbox', 1],
      ['FIFO (On)', 2],
      ['FIFO Relaxed', 3],
    ],
  },
  {
    name: 'astc_recompression_method',
    section: 'Renderer',
    key: 'astc_recompression',
    values: [
      ['Uncompressed', 0],
      ['BC1 (Low Quality)', 1],
      ['BC3 (Medium Quality)', 2],
    ],
  },
  {
    name: 'nvdec_emulation',
    section: 'Renderer',
    key: 'nvdec_emulation',
    values: [
      ['None', 0],
      ['CPU', 1],
      ['GPU', 2],
    ],
  },
  {
    name: 'vram_usage_mode',
    section: 'Renderer',
    key: 'vram_usage_mode',
    values: [
      ['Conservative', 0],
      ['Aggressive', 1],
    ],
  },
  {
    name: 'optimize_spirv_output',
    section: 'Renderer',
    key: 'optimize_spirv_output',
    values: [
      ['Never', 0],
      ['On Load', 1],
      ['Always', 2],
    ],
  },
  {
    name: 'extended_dynamic_state',
    section: 'Renderer',
    key: 'dyna_state',
    values: [
      [0, 0],
      [1, 1],
      [2, 2],
      [3, 3],
    ],
  },
  {
    name: 'audio_output_engine',
    section: 'Audio',
    key: 'output_engine',
    values: [
      ['Auto', 0],
      ['cubeb', 1],
      ['Null', 3],
      ['oboe', 4],
    ],
  },
  {
    name: 'docked_mode',
    section: 'System',
    key: 'use_docked_mode',
    values: [
      [true, 1],
      [false, 0],
    ],
  },
  {
    name: 'fast_cpu_time',
    section: 'Cpu',
    key: 'fast_cpu_time',
    values: [
      [true, 1],
      [false, 0],
    ],
  },
  {
    name: 'use_fast_gpu_time',
    section: 'Renderer',
    key: 'fast_gpu_time',
    values: [
      [true, 1],
      [false, 0],
    ],
  },
  yesNo('limit_speed', 'Core', 'use_speed_limit'),
  yesNo('synchronize_core_speed', 'Core', 'sync_core_speed'),
  yesNo('disk_shader_cache', 'Renderer', 'use_disk_shader_cache'),
  yesNo('use_async_shaders', 'Renderer', 'use_asynchronous_shaders'),
  yesNo('use_reactive_flushing', 'Renderer', 'use_reactive_flushing'),
  yesNo('enhanced_frame_pacing', 'Renderer', 'frame_interpolation'),
  yesNo('provoking_vertex', 'Renderer', 'provoking_vertex'),
  yesNo('descriptor_indexing', 'Renderer', 'descriptor_indexing'),
  yesNo('enable_lru_cache', 'System', 'use_lru_cache'),
]

const CASES = CONTRACTS.flatMap((contract) =>
  contract.values.map(([answer, inFile]) => ({ ...contract, answer, inFile })),
)

function exportAnswer(name: string, value: Answer): string {
  return serializeEdenConfig(
    convertToEdenConfig({
      listingId: 'report',
      gameId: 'game',
      customFieldValues: [{ customFieldDefinition: { name, label: name, type: 'TEXT' }, value }],
    }),
  )
}

function field(name: string, values?: string[]): CustomFieldImportDefinition {
  return {
    id: name,
    name,
    label: name,
    type: CustomFieldType.TEXT,
    isRequired: false,
    options: values?.map((value) => ({ value, label: value })),
  }
}

function linesOfSection(ini: string, section: string): string[] {
  return ini.split(`[${section}]\n`)[1].split('\n\n')[0].split('\n')
}

describe('Eden settings, as read by Eden v0.2.1', () => {
  it.each(CASES)('writes $name "$answer" as $key=$inFile and reads it back', (testCase) => {
    const ini = exportAnswer(testCase.name, testCase.answer)

    expect(linesOfSection(ini, testCase.section)).toEqual(
      expect.arrayContaining([
        `${testCase.key}\\use_global=false`,
        `${testCase.key}\\default=false`,
        `${testCase.key}=${testCase.inFile}`,
      ]),
    )
    expect(parseEdenConfigFromIni(ini, [field(testCase.name)])).toEqual({
      values: [{ id: testCase.name, value: testCase.answer }],
      missing: [],
      warnings: [],
    })
  })

  it.each([
    ['gpu_api', 'Other'],
    ['anti_aliasing_method', 'Other'],
    ['window_adapting_filter', 'NVIDIA'],
    ['vsync_mode', 'N/A'],
    ['fast_cpu_time', 'https://youtu.be/example'],
  ])('leaves %s to Eden when the answer is "%s"', (name, answer) => {
    expect(exportAnswer(name, answer)).not.toContain('\\use_global=false')
  })

  it.each([
    ['fast_cpu_time', 'Cpu', 'use_fast_cpu_time=true\nfast_cpu_time=0', true],
    ['fast_cpu_time', 'Cpu', 'use_fast_cpu_time=false\nfast_cpu_time=1', false],
    ['fast_cpu_time', 'Cpu', 'fast_cpu_time=2', true],
    ['use_fast_gpu_time', 'Renderer', 'fast_gpu_time=0', false],
  ])('reads %s from old and new files: %s %s', (name, section, entries, expected) => {
    const result = parseEdenConfigFromIni(`[${section}]\n${entries}`, [field(name)])
    expect(result.values).toEqual([{ id: name, value: expected }])
  })
})

describe('Eden import', () => {
  it('picks the form option for the same resolution scale', () => {
    const resolution = field('resolution', ['0.75', '1', '1.5', '2'])
    const result = parseEdenConfigFromIni('[Renderer]\nresolution_setup=5', [resolution])
    expect(result.values).toEqual([{ id: 'resolution', value: '1.5' }])
  })

  it('warns about a value the form does not offer and keeps the default', () => {
    const filter = { ...field('window_adapting_filter', ['Bilinear']), defaultValue: 'Bilinear' }
    const result = parseEdenConfigFromIni('[Renderer]\nscaling_filter=4', [filter])
    expect(result.values).toEqual([{ id: 'window_adapting_filter', value: 'Bilinear' }])
    expect(result.warnings).toEqual([
      'window_adapting_filter: the form has no choice for "4" from this file.',
    ])
  })

  it('does not read a setting that the file leaves to the global settings', () => {
    const docked = { ...field('docked_mode'), defaultValue: false }
    const ini = '[System]\nuse_docked_mode\\use_global=true\nuse_docked_mode=1'
    const result = parseEdenConfigFromIni(ini, [docked])
    expect(result.values).toEqual([{ id: 'docked_mode', value: false }])
    expect(result.warnings).toEqual([
      '1 setting not found in this file. Check the answers we could not fill in.',
    ])
  })
})
