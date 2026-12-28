import { choice, flag, type IniMapping, wholeNumber } from '@/shared/emulator-config/ini'

export const AZAHAR_SECTIONS = [
  'Core',
  'System',
  'Renderer',
  'Layout',
  'Utility',
  'Audio',
  'Debugging',
] as const
export type AzaharSection = (typeof AZAHAR_SECTIONS)[number]

const MICROSECONDS_PER_PERCENT = 100
const MAX_RESOLUTION_FACTOR = 18

/** Maps "2" to 2 and so on, with a suffix for the "2x" labels of older reports. */
function scaleFactors(suffix = ''): Record<string, number> {
  const factors = Array.from({ length: MAX_RESOLUTION_FACTOR }, (_, index) => index + 1)
  return Object.fromEntries(factors.map((factor) => [`${factor}${suffix}`, factor]))
}

function renderThreadDelay(): IniMapping<AzaharSection> {
  return {
    section: 'Renderer',
    key: 'delay_game_render_thread_us',
    toConfig: (answer) => {
      const percent = String(answer).trim() === '' ? NaN : Number(answer)
      if (Number.isNaN(percent)) return undefined
      return Math.min(100, Math.max(0, Math.round(percent))) * MICROSECONDS_PER_PERCENT
    },
    fromConfig: (value) => {
      const percent = Math.round(Number(value) / MICROSECONDS_PER_PERCENT)
      return /^\d+$/.test(value) && percent <= 100 ? percent : undefined
    },
  }
}

const asyncShaderCompilation = flag('Renderer', 'async_shader_compilation')

export const AZAHAR_FIELD_MAPPINGS: ReadonlyMap<string, IniMapping<AzaharSection>> = new Map<
  string,
  IniMapping<AzaharSection>
>([
  ['cpu_jit', flag('Core', 'use_cpu_jit')],
  ['cpu_clock_speed', wholeNumber('Core', 'cpu_clock_percentage', { min: 25, max: 400 })],
  ['limit_speed', flag('Renderer', 'use_frame_limit')],
  ['limit_speed_percent', wholeNumber('Renderer', 'frame_limit', { min: 1, max: 200 })],
  ['new_3ds_mode', flag('System', 'is_new_3ds')],
  ['use_lle_applets', flag('System', 'lle_applets')],
  [
    'region',
    choice('System', 'region_value', {
      'Auto-Select': -1,
      JPN: 0,
      USA: 1,
      EUR: 2,
      AUS: 3,
      CHN: 4,
      KOR: 5,
      TWN: 6,
    }),
  ],
  [
    'graphics_api',
    choice(
      'Renderer',
      'graphics_api',
      { Software: 0, OpenGLES: 1, Vulkan: 2 },
      { OpenGL: 1, 'OpenGL ES': 1 },
    ),
  ],
  ['enable_spiri_v_shader_generation', flag('Renderer', 'spirv_shader_gen')],
  ['disable_spir_v_optimizer', flag('Renderer', 'disable_spirv_optimizer')],
  ['enable_async_shader_compilation', asyncShaderCompilation],
  ['enable_async_shader_complication', asyncShaderCompilation],
  [
    'internal_resolution',
    choice(
      'Renderer',
      'resolution_factor',
      { ...scaleFactors(), auto: 0, native: 1 },
      scaleFactors('x'),
    ),
  ],
  ['linear_filtering', flag('Renderer', 'filter_mode')],
  ['accurate_multiplication', flag('Renderer', 'shaders_accurate_mul')],
  ['disk_shader_cache', flag('Renderer', 'use_disk_shader_cache')],
  [
    'texture_filter',
    choice(
      'Renderer',
      'texture_filter',
      { None: 0, Anime4K: 1, Bicubic: 2, ScaleForce: 3, xBRZ: 4, MMPX: 5 },
      { 'No Filter': 0 },
    ),
  ],
  [
    'texture_sampling',
    choice(
      'Renderer',
      'texture_sampling',
      { 'Game Controlled': 0, 'Nearest Neighbor': 1, Linear: 2 },
      { Nearest: 1 },
    ),
  ],
  ['delay_game_render_thread', renderThreadDelay()],
  [
    'stereoscopic_3d_mode',
    choice('Renderer', 'render_3d', {
      Off: 0,
      'Side by Side': 1,
      'Side by Side Full Width': 2,
      Anaglyph: 3,
      Interlaced: 4,
      'Reverse Interlaced': 5,
      'Cardboard VR': 6,
    }),
  ],
  ['enable_hardware_shader', flag('Renderer', 'use_hw_shader')],
  ['enable_vsync', flag('Renderer', 'use_vsync')],
  ['enable_shader_jit', flag('Renderer', 'use_shader_jit')],
  ['simulate_3ds_gpu_timings', flag('Renderer', 'simulate_3ds_gpu_timings')],
  ['skip_presenting_duplicate_frames', flag('Renderer', 'use_skip_duplicate_frames')],
  ['limit_frames_ahead_of_gpu', flag('Renderer', 'use_limit_frames_ahead_of_gpu')],
  ['custom_textures', flag('Utility', 'custom_textures')],
  ['audio_stretching', flag('Audio', 'enable_audio_stretching')],
  ['enable_realtime_audio', flag('Audio', 'enable_realtime_audio')],
  [
    'layout_option',
    choice(
      'Layout',
      'layout_option',
      {
        Default: 0,
        'Single Screen': 1,
        'Large Screen': 2,
        'Side by Side': 3,
        'Hybrid Screen': 4,
        'Custom Layout': 5,
      },
      { 'Side Screen': 3, 'Separate Windows': 4 },
    ),
  ],
  ['swap_screen', flag('Layout', 'swap_screen')],
  ['upright_screen', flag('Layout', 'upright_screen')],
  ['delay_start_with_lle_modules', flag('Debugging', 'delay_start_for_lle_modules')],
])
