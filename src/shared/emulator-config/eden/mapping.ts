import type { EdenConfigSection, EdenSettingValue } from './types'

type EdenFieldValue = string | number | boolean

export interface EdenFieldMapping {
  section: EdenConfigSection
  key: string
  /** Eden up to 0.0.4 also needs this switch before it reads the setting itself. */
  switchKey?: string
  /** Returns undefined for an answer Eden has no value for. */
  toConfig: (answer: unknown) => EdenSettingValue | undefined
  /** Returns undefined for a value the form has no answer for. */
  fromConfig: (value: string) => EdenFieldValue | undefined
}

export const EDEN_DRIVER_FIELD = 'dynamic_driver_version'
export const EDEN_RESOLUTION_FIELDS = new Set(['resolution', 'rosolution'])

const MAX_DYNAMIC_STATE = 3

function choice(
  section: EdenConfigSection,
  key: string,
  values: Record<string, number>,
): EdenFieldMapping {
  const entries = Object.entries(values)
  const valueByAnswer = new Map(entries)

  return {
    section,
    key,
    toConfig: (answer) => valueByAnswer.get(String(answer)),
    fromConfig: (value) => entries.find(([, number]) => String(number) === value)?.[0],
  }
}

function parseFlag(value: string): boolean | undefined {
  if (value === 'true' || value === '1') return true
  if (value === 'false' || value === '0') return false
  return undefined
}

function flag(section: EdenConfigSection, key: string): EdenFieldMapping {
  return {
    section,
    key,
    toConfig: (answer) => (typeof answer === 'boolean' ? answer : undefined),
    fromConfig: parseFlag,
  }
}

/** A yes or no answer for a setting that Eden stores as a level, with 0 as off. */
function levelFlag(section: EdenConfigSection, key: string, switchKey?: string): EdenFieldMapping {
  return {
    section,
    key,
    switchKey,
    toConfig: (answer) => (typeof answer === 'boolean' ? Number(answer) : undefined),
    fromConfig: (value) => (/^\d+$/.test(value) ? Number(value) !== 0 : parseFlag(value)),
  }
}

function dynamicState(): EdenFieldMapping {
  return {
    section: 'Renderer',
    key: 'dyna_state',
    toConfig: (answer) => {
      const level = typeof answer === 'string' && answer.trim() === '' ? NaN : Number(answer)
      if (Number.isNaN(level)) return undefined
      return Math.min(MAX_DYNAMIC_STATE, Math.max(0, Math.round(level)))
    },
    fromConfig: (value) => {
      const level = Number(value)
      return /^\d+$/.test(value) && level <= MAX_DYNAMIC_STATE ? level : undefined
    },
  }
}

// Numbers come from src/common/settings_enums.h in Eden v0.2.1.
export const EDEN_FIELD_MAPPINGS: ReadonlyMap<string, EdenFieldMapping> = new Map([
  [
    'cpu_backend',
    choice('Cpu', 'cpu_backend', { 'Dynamic (Slow)': 0, 'Native code execution (NCE)': 1 }),
  ],
  [
    'cpu_accuracy',
    choice('Cpu', 'cpu_accuracy', { Auto: 0, Accurate: 1, Unsafe: 2, 'Paranoid (Slow)': 3 }),
  ],
  ['fast_cpu_time', levelFlag('Cpu', 'fast_cpu_time', 'use_fast_cpu_time')],
  ['synchronize_core_speed', flag('Core', 'sync_core_speed')],
  ['limit_speed', flag('Core', 'use_speed_limit')],
  ['gpu_api', choice('Renderer', 'backend', { OpenGL: 0, Vulkan: 1 })],
  ['disk_shader_cache', flag('Renderer', 'use_disk_shader_cache')],
  ['use_async_shaders', flag('Renderer', 'use_asynchronous_shaders')],
  ['use_reactive_flushing', flag('Renderer', 'use_reactive_flushing')],
  ['anti_aliasing_method', choice('Renderer', 'anti_aliasing', { None: 0, FXAA: 1, SMAA: 2 })],
  [
    'anisotropic_filtering',
    choice('Renderer', 'max_anisotropy', {
      Auto: 0,
      Default: 1,
      '2x': 2,
      '4x': 3,
      '8x': 4,
      '16x': 5,
    }),
  ],
  [
    'vsync_mode',
    choice('Renderer', 'use_vsync', {
      'Immediate (Off)': 0,
      Mailbox: 1,
      'FIFO (On)': 2,
      'FIFO Relaxed': 3,
    }),
  ],
  [
    'astc_recompression_method',
    choice('Renderer', 'astc_recompression', {
      Uncompressed: 0,
      'BC1 (Low Quality)': 1,
      'BC3 (Medium Quality)': 2,
    }),
  ],
  ['nvdec_emulation', choice('Renderer', 'nvdec_emulation', { None: 0, CPU: 1, GPU: 2 })],
  ['vram_usage_mode', choice('Renderer', 'vram_usage_mode', { Conservative: 0, Aggressive: 1 })],
  ['use_fast_gpu_time', levelFlag('Renderer', 'fast_gpu_time', 'use_fast_gpu_time')],
  ['enhanced_frame_pacing', flag('Renderer', 'frame_interpolation')],
  ['extended_dynamic_state', dynamicState()],
  ['provoking_vertex', flag('Renderer', 'provoking_vertex')],
  ['descriptor_indexing', flag('Renderer', 'descriptor_indexing')],
  [
    'accuracy_level',
    choice('Renderer', 'gpu_accuracy', { Normal: 0, High: 1, 'Extreme (Slow)': 2 }),
  ],
  [
    'window_adapting_filter',
    choice('Renderer', 'scaling_filter', {
      'Nearest Neighbor': 0,
      Bilinear: 1,
      Bicubic: 2,
      Gaussian: 3,
      ScaleForce: 5,
      'AMD FidelityFX - Super Resolution': 6,
    }),
  ],
  [
    'optimize_spirv_output',
    choice('Renderer', 'optimize_spirv_output', { Never: 0, 'On Load': 1, Always: 2 }),
  ],
  [
    'audio_output_engine',
    choice('Audio', 'output_engine', { Auto: 0, cubeb: 1, Null: 3, oboe: 4 }),
  ],
  ['docked_mode', levelFlag('System', 'use_docked_mode')],
  ['enable_lru_cache', flag('System', 'use_lru_cache')],
])
