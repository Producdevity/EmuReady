import { describe, expect, it } from 'vitest'
import { importAzaharConfig } from './importer'
import type { ImportField } from '@/shared/emulator-config/import-fields'

const baseFields: ImportField[] = [
  {
    id: 'graphics_api',
    name: 'graphics_api',
    label: 'Graphics API',
    parsedOptions: [
      { value: 'OpenGLES', label: 'OpenGLES' },
      { value: 'Software', label: 'Software' },
      { value: 'Vulkan', label: 'Vulkan' },
    ],
  },
  {
    id: 'internal_resolution',
    name: 'internal_resolution',
    label: 'Internal Resolution',
    parsedOptions: [
      { value: 'native', label: 'native' },
      { value: '2', label: '2x' },
      { value: '3', label: '3x' },
    ],
  },
  {
    id: 'texture_filter',
    name: 'texture_filter',
    label: 'Texture Filter',
    parsedOptions: [
      { value: 'None', label: 'None' },
      { value: 'ScaleForce', label: 'ScaleForce' },
    ],
  },
  {
    id: 'texture_sampling',
    name: 'texture_sampling',
    label: 'Texture Sampling',
    parsedOptions: [
      { value: 'Game Controlled', label: 'Game Controlled' },
      { value: 'Linear', label: 'Linear' },
    ],
  },
  {
    id: 'delay_game_render_thread',
    name: 'delay_game_render_thread',
    label: 'Delay Game Render Thread',
  },
  {
    id: 'stereoscopic_3d_mode',
    name: 'stereoscopic_3d_mode',
    label: 'Stereoscopic Mode',
    parsedOptions: [
      { value: 'Off', label: 'Off' },
      { value: 'Anaglyph', label: 'Anaglyph' },
    ],
  },
  {
    id: 'cpu_jit',
    name: 'cpu_jit',
    label: 'CPU JIT',
  },
  {
    id: 'enable_hardware_shader',
    name: 'enable_hardware_shader',
    label: 'Enable Hardware Shader',
  },
  {
    id: 'enable_vsync',
    name: 'enable_vsync',
    label: 'Enable VSync',
  },
  {
    id: 'delay_start_with_lle_modules',
    name: 'delay_start_with_lle_modules',
    label: 'Delay Start With LLE Modules',
  },
  {
    id: 'layout_option',
    name: 'layout_option',
    label: 'Layout Option',
    parsedOptions: [
      { value: 'Default', label: 'Default' },
      { value: 'Side by Side', label: 'Side by Side' },
    ],
  },
  {
    id: 'swap_screen',
    name: 'swap_screen',
    label: 'Swap Screen',
  },
  {
    id: 'upright_screen',
    name: 'upright_screen',
    label: 'Upright Screen',
  },
]

describe('importAzaharConfig', () => {
  it('maps Azahar INI values to custom field values', () => {
    const ini = `
[Renderer]
graphics_api=2
spirv_shader_gen=true
disable_spirv_optimizer=false
async_shader_compilation=true
resolution_factor=3
filter_mode=false
shaders_accurate_mul=true
use_disk_shader_cache=false
texture_filter=3
texture_sampling=2
delay_game_render_thread_us=500
render_3d=3
use_hw_shader=true
use_vsync=false

[Core]
use_cpu_jit=false

[Debugging]
delay_start_for_lle_modules=true

[Layout]
layout_option=3
swap_screen=true
upright_screen=false
`

    const result = importAzaharConfig(ini, baseFields)

    expect(result.warnings).toEqual([])
    expect(result.values).toEqual(
      expect.arrayContaining([
        { id: 'graphics_api', value: 'Vulkan' },
        { id: 'internal_resolution', value: '3' },
        { id: 'texture_filter', value: 'ScaleForce' },
        { id: 'texture_sampling', value: 'Linear' },
        { id: 'delay_game_render_thread', value: 5 },
        { id: 'stereoscopic_3d_mode', value: 'Anaglyph' },
        { id: 'cpu_jit', value: false },
        { id: 'enable_hardware_shader', value: true },
        { id: 'enable_vsync', value: false },
        { id: 'delay_start_with_lle_modules', value: true },
        { id: 'layout_option', value: 'Side by Side' },
        { id: 'swap_screen', value: true },
        { id: 'upright_screen', value: false },
      ]),
    )
  })

  it('fills nothing in for settings the file does not contain', () => {
    expect(importAzaharConfig('[Renderer]\n', baseFields)).toEqual({
      values: [],
      warnings: ['13 settings missing from the configuration. Check the other answers.'],
    })
  })

  it('warns about a value the form does not offer', () => {
    const result = importAzaharConfig('[Renderer]\nresolution_factor=9', [baseFields[1]])
    expect(result).toEqual({
      values: [],
      warnings: ['Internal Resolution: the form has no choice for "9".'],
    })
  })

  it('shortens a long value in the warning', () => {
    const { warnings } = importAzaharConfig(`[Renderer]\nresolution_factor=${'9'.repeat(500)}`, [
      baseFields[1],
    ])
    expect(warnings).toEqual([
      expect.stringMatching(/^Internal Resolution: the form has no choice for "9{10,80}\.\.\."\.$/),
    ])
  })

  it('supports corrected async shader field name in upload parsing', () => {
    const fields: ImportField[] = [
      {
        id: 'enable_async_shader_compilation',
        name: 'enable_async_shader_compilation',
        label: 'Enable Async Shader Compilation',
      },
    ]

    const ini = `
[Renderer]
async_shader_compilation=true
`

    const result = importAzaharConfig(ini, fields)
    expect(result.values).toEqual(
      expect.arrayContaining([{ id: 'enable_async_shader_compilation', value: true }]),
    )
  })
})
