import { describe, expect, it } from 'vitest'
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
        swap_screen: true,
        disk_shader_cache: false,
        cpu_jit: false,
        graphics_api: 'Vulkan',
        delay_start_with_lle_modules: false,
      }),
    ).toBe(`[Core]
use_cpu_jit=false

[Renderer]
use_disk_shader_cache=false
graphics_api=2

[Layout]
swap_screen=true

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
    ['limit_speed_percent', '200', 'frame_limit=200'],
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
    ['cpu_clock_speed', 401],
    ['cpu_clock_speed', 12.5],
    ['limit_speed_percent', 0],
  ])('leaves out %s %s, which is outside the form range', (name, answer) => {
    expect(exportAnswers({ [name]: answer })).toBe('')
  })
})
