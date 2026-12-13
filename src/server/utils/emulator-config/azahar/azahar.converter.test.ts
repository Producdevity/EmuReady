import { describe, expect, it } from 'vitest'
import { importAzaharConfig } from '@/shared/emulator-config/azahar/importer'
import { exportAzaharConfig } from './azahar.converter'
import type { Prisma } from '@orm/client'

function exportAnswers(answers: Record<string, Prisma.JsonValue>): string {
  return exportAzaharConfig(
    Object.entries(answers).map(([name, value]) => ({ customFieldDefinition: { name }, value })),
  )
}

describe('exportAzaharConfig', () => {
  it('writes each answer into its section', () => {
    expect(
      exportAnswers({
        graphics_api: 'Vulkan',
        enable_spiri_v_shader_generation: true,
        disable_spir_v_optimizer: false,
        enable_async_shader_compilation: true,
        internal_resolution: '3',
        linear_filtering: true,
        accurate_multiplication: true,
        disk_shader_cache: false,
        texture_filter: 'Anime4K',
        delay_game_render_thread: 50,
        stereoscopic_3d_mode: 'Anaglyph',
        cpu_jit: false,
        enable_hardware_shader: false,
        enable_vsync: false,
        delay_start_with_lle_modules: false,
        layout_option: 'Side by Side',
        swap_screen: true,
        upright_screen: false,
      }),
    ).toBe(`[Core]
use_cpu_jit=false

[Renderer]
graphics_api=2
spirv_shader_gen=true
disable_spirv_optimizer=false
async_shader_compilation=true
resolution_factor=3
filter_mode=true
shaders_accurate_mul=true
use_disk_shader_cache=false
texture_filter=1
delay_game_render_thread_us=5000
render_3d=3
use_hw_shader=false
use_vsync=false

[Layout]
layout_option=3
swap_screen=true
upright_screen=false

[Debugging]
delay_start_for_lle_modules=false`)
  })

  it.each([
    ['internal_resolution', '4x', 'resolution_factor=4'],
    ['internal_resolution', 'auto', 'resolution_factor=0'],
    ['graphics_api', 'OpenGL', 'graphics_api=1'],
    ['layout_option', 'Separate Windows', 'layout_option=4'],
    ['texture_sampling', 'Nearest', 'texture_sampling=1'],
    ['enable_async_shader_complication', true, 'async_shader_compilation=true'],
    ['enable_vsync', 'false', 'use_vsync=false'],
    ['delay_game_render_thread', '50', 'delay_game_render_thread_us=5000'],
  ])('understands the older answer %s "%s"', (name, answer, line) => {
    expect(exportAnswers({ [name]: answer }).split('\n')).toContain(line)
  })

  it.each([
    ['dynamic_driver_version', 'Test Driver'],
    ['graphics_api', 'Other'],
    ['delay_game_render_thread', ''],
    ['delay_game_render_thread', null],
    ['enable_vsync', null],
  ])('leaves out %s "%s", which Azahar has no value for', (name, answer) => {
    expect(exportAnswers({ [name]: answer })).toBe('')
  })

  it.each([
    ['stereoscopic_3d_mode', 'Side by Side Full Width', 'render_3d=2'],
    ['internal_resolution', '18', 'resolution_factor=18'],
    ['region', 'Auto-Select', 'region_value=-1'],
    ['cpu_clock_speed', 150, 'cpu_clock_percentage=150'],
    ['limit_speed_percent', '200', 'frame_limit=200'],
  ])('writes %s "%s" as Azahar 2127 reads it', (name, answer, line) => {
    expect(exportAnswers({ [name]: answer }).split('\n')).toContain(line)
  })

  it.each([
    ['cpu_clock_speed', 401],
    ['cpu_clock_speed', 12.5],
    ['limit_speed_percent', 0],
  ])('leaves out %s %s, which is outside the form range', (name, answer) => {
    expect(exportAnswers({ [name]: answer })).toBe('')
  })

  it('writes a file that imports as the same answers', () => {
    const answers = {
      graphics_api: 'OpenGLES',
      internal_resolution: 'native',
      texture_filter: 'xBRZ',
      delay_game_render_thread: 12,
      stereoscopic_3d_mode: 'Cardboard VR',
      enable_vsync: false,
      cpu_clock_speed: 125,
      limit_speed: true,
      limit_speed_percent: 100,
      new_3ds_mode: true,
      use_lle_applets: false,
      region: 'EUR',
      enable_shader_jit: true,
      simulate_3ds_gpu_timings: false,
      skip_presenting_duplicate_frames: true,
      limit_frames_ahead_of_gpu: false,
      custom_textures: true,
      audio_stretching: true,
      enable_realtime_audio: false,
    }
    const fields = Object.keys(answers).map((name) => ({ id: name, name, label: name }))
    const result = importAzaharConfig(exportAnswers(answers), fields)

    expect(result).toEqual({
      values: Object.entries(answers).map(([id, value]) => ({ id, value })),
      warnings: [],
    })
  })
})
