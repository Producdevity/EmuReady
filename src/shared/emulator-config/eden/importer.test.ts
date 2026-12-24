import { describe, expect, it } from 'vitest'
import { importEdenConfig } from './importer'
import type { ImportField } from '@/shared/emulator-config/import-fields'

const baseFields: ImportField[] = [
  {
    id: 'cpu_backend',
    name: 'cpu_backend',
    label: 'CPU Backend',
    parsedOptions: [
      { value: 'Native code execution (NCE)', label: 'Native code execution (NCE)' },
      { value: 'Dynamic (Slow)', label: 'Dynamic (Slow)' },
    ],
  },
  {
    id: 'cpu_accuracy',
    name: 'cpu_accuracy',
    label: 'CPU Accuracy',
    parsedOptions: [
      { value: 'Auto', label: 'Auto' },
      { value: 'Accurate', label: 'Accurate' },
      { value: 'Unsafe', label: 'Unsafe' },
    ],
  },
  {
    id: 'gpu_backend',
    name: 'gpu_api',
    label: 'GPU Backend',
    parsedOptions: [
      { value: 'Vulkan', label: 'Vulkan' },
      { value: 'OpenGL', label: 'OpenGL' },
    ],
  },
  {
    id: 'use_disk_shader_cache',
    name: 'disk_shader_cache',
    label: 'Disk shader cache',
  },
  {
    id: 'resolution_setup',
    name: 'resolution',
    label: 'Resolution Scale',
  },
  {
    id: 'docked_mode',
    name: 'docked_mode',
    label: 'Docked Mode',
  },
]

describe('importEdenConfig', () => {
  it('maps Eden INI values to custom field values', () => {
    const ini = `
[Cpu]
cpu_backend=1
cpu_accuracy=1

[Renderer]
backend=0
use_disk_shader_cache=false
resolution_setup=6
dyna_state=2
frame_interpolation=true

[System]
use_docked_mode=true
`

    const result = importEdenConfig(ini, [
      ...baseFields,
      {
        id: 'extended_dynamic_state',
        name: 'extended_dynamic_state',
        label: 'Extended Dynamic State',
      },
      {
        id: 'enhanced_frame_pacing',
        name: 'enhanced_frame_pacing',
        label: 'Enhanced Frame Pacing',
      },
    ])

    expect(result.values).toEqual(
      expect.arrayContaining([
        { id: 'cpu_backend', value: 'Native code execution (NCE)' },
        { id: 'cpu_accuracy', value: 'Accurate' },
        { id: 'gpu_backend', value: 'OpenGL' },
        { id: 'use_disk_shader_cache', value: false },
        { id: 'resolution_setup', value: '2.0x' },
        { id: 'docked_mode', value: true },
        { id: 'extended_dynamic_state', value: 2 },
        { id: 'enhanced_frame_pacing', value: true },
      ]),
    )
    expect(result.warnings).toEqual([])
  })

  it('returns only settings from the file', () => {
    const ini = `
[Renderer]
backend=1
`

    const fields: ImportField[] = [
      ...baseFields,
      {
        id: 'driver_path',
        name: 'dynamic_driver_version',
        label: 'GPU Driver',
      },
      {
        id: 'accuracy_level',
        name: 'accuracy_level',
        label: 'GPU Accuracy',
        parsedOptions: [
          { value: 'Normal', label: 'Normal' },
          { value: 'High', label: 'High' },
        ],
      },
    ]

    const result = importEdenConfig(ini, fields)

    expect(result.values).toEqual([{ id: 'gpu_backend', value: 'Vulkan' }])
  })
})
