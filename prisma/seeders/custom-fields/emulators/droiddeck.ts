import { CustomFieldType } from '@orm'
import { defineCustomFieldConfig, type CustomFieldSeed } from '../config'
import {
  AVERAGE_FPS_FIELD,
  DRIVER_VERSION_FIELD,
  EMULATOR_VERSION_FIELD,
  GAME_VERSION_FIELD,
  MEDIA_URL_FIELD,
  YOUTUBE_FIELD,
} from '../reportFields'
import { type EmulatorCustomFieldConfig } from '../sync'

// The settings that change how a game runs in DroidDeck 0.8.0085 (Droid-Deck/DroidDeck@2934f5b),
// with the defaults of a fresh install and the English labels. A report records the value the game
// ran with, so a per-game override and its global default share one field. Names are the stored
// keys in snake_case; keys of a JSON config (power, frame generation) carry its name as a prefix.
// Left out: logging and diagnostics, overlays, touch controls, notch and picture position,
// per-device CPU and GPU clock limits, fan curves, and paths of added games. The environment
// variable picker is one free-text field, as DroidDeck stores the variables per game.

function select(
  name: string,
  label: string,
  options: readonly (readonly [value: string, label: string])[],
  defaultValue: string | null,
): CustomFieldSeed {
  return {
    name,
    label,
    type: CustomFieldType.SELECT,
    options: options.map(([value, optionLabel]) => ({ value, label: optionLabel })),
    defaultValue,
  }
}

function toggle(name: string, label: string, defaultValue: boolean | null): CustomFieldSeed {
  return { name, label, type: CustomFieldType.BOOLEAN, defaultValue }
}

function text(
  name: string,
  label: string,
  defaultValue: string | null,
  placeholder: string | null,
): CustomFieldSeed {
  return { name, label, type: CustomFieldType.TEXT, defaultValue, placeholder }
}

function range(
  name: string,
  label: string,
  bounds: { min: number; max: number; unit: string | null },
  defaultValue: number,
): CustomFieldSeed {
  return {
    name,
    label,
    type: CustomFieldType.RANGE,
    rangeMin: bounds.min,
    rangeMax: bounds.max,
    rangeUnit: bounds.unit,
    rangeDecimals: 0,
    defaultValue,
  }
}

// Existing reports use this field, so its options and required flag stay as they are.
const STORE_FIELD = {
  name: 'store',
  label: 'Store',
  type: CustomFieldType.SELECT,
  isRequired: true,
  options: [
    { value: 'Steam', label: 'Steam' },
    { value: 'Epic', label: 'Epic' },
    { value: 'GOG', label: 'GOG' },
    { value: 'Amazon Luna', label: 'Amazon Luna' },
    { value: 'Windows', label: 'Windows' },
    { value: 'Other', label: 'Other' },
  ],
  defaultValue: 'Steam',
} as const satisfies CustomFieldSeed

export const customFieldConfigs: EmulatorCustomFieldConfig[] = [
  {
    emulator: 'DroidDeck',
    config: defineCustomFieldConfig([
      [
        'Report Details',
        [
          EMULATOR_VERSION_FIELD,
          DRIVER_VERSION_FIELD,
          STORE_FIELD,
          GAME_VERSION_FIELD,
          AVERAGE_FPS_FIELD,
          MEDIA_URL_FIELD,
          YOUTUBE_FIELD,
        ],
      ],
      [
        'Game Settings',
        [
          toggle('droiddeck_no_steam', 'Start without Steam', false),
          text(
            'droiddeck_game_resolution',
            'Game resolution',
            null,
            'Empty = Match screen | 1280x720 | /1.5 | /2 | /3',
          ),
          text('launch_options', 'Launch options', null, null),
          select(
            'use_steam_controller_config',
            'Steam Input',
            [
              ['1', "Use Steam's default"],
              ['2', 'Enable Steam Input'],
              ['0', 'Disable Steam Input'],
            ],
            '1',
          ),
          // DroidDeck stores Stock FEX as an empty id and a per-game preset as FEX_* variables;
          // STOCK and CUSTOM stand in for those, as select values cannot be empty.
          select(
            'fex_preset',
            'FEX preset',
            [
              ['STOCK', 'Stock FEX'],
              ['STABILITY', 'Stability'],
              ['COMPATIBILITY', 'Compatibility'],
              ['INTERMEDIATE', 'Intermediate'],
              ['PERFORMANCE', 'Performance'],
              ['PERFORMANCE_TSO', 'Performance + TSO'],
              ['EXTREME', 'Extreme'],
              ['EXTREME_TSO', 'Extreme + TSO'],
              ['EXTREME_GN', 'Extreme-gn'],
              ['DENUVO', 'Denuvo'],
              ['CUSTOM', 'Custom'],
            ],
            'PERFORMANCE_TSO',
          ),
          select(
            'wine_sync',
            'Wine sync',
            [
              ['ntsync', 'ntsync'],
              ['fsync', 'fsync'],
              ['esync', 'esync'],
              ['wineserver', 'wineserver'],
            ],
            'ntsync',
          ),
          select(
            'droiddeck_upscale_mode',
            'In-game upscaler',
            [
              ['auto', 'Auto'],
              ['fsr', 'FSR and XeSS games'],
              ['dlss', 'DLSS games'],
              ['native', 'Native FSR 4'],
              ['off', 'Off'],
            ],
            'off',
          ),
          select(
            'droiddeck_upscale_engine',
            'Upscaler',
            [
              ['fsr4_1_lite_gpu', 'FSR 4 Lite'],
              ['fsr4_1_full_gpu', 'FSR 4'],
              ['xess3_gpu', 'XeSS 3'],
              ['fsr3_gpu', 'Basic temporal'],
              ['sgsr2_gpu', 'Snapdragon GSR 2'],
              ['fsr4_1_full_npu', 'FSR 4 on NPU'],
              ['fsr4_1_lite_npu', 'FSR 4 Lite on NPU'],
            ],
            'fsr4_1_lite_gpu',
          ),
          select(
            'droiddeck_upscale_sharpness',
            'Upscaler sharpness',
            ['0', '25', '40', '55', '70', '85', '100'].map(
              (value) => [value, `${value}%`] as const,
            ),
            '55',
          ),
          toggle('droiddeck_upscale_sigfix', 'DLSS signature fix', true),
          toggle('droiddeck_upscale_npu_sync', 'NPU sync', false),
          toggle('dd_directcontroller', 'Direct controller', true),
          {
            name: 'game_environment',
            label: 'Game environment',
            type: CustomFieldType.TEXTAREA,
            placeholder: 'One NAME=value per line, e.g. PROTON_USE_WINED3D=1',
          },
        ],
      ],
      [
        'Components',
        [
          text('proton', 'Proton', null, 'e.g. DroidDeck-Proton 11-14.6'),
          text('dxvk', 'DXVK', 'original', 'original, or the installed .wcp package'),
          text('vkd3d', 'VKD3D-Proton', 'original', 'original, or the installed .wcp package'),
          text('fex', 'FEX', 'original', 'original, or the installed .wcp package'),
          text('windows_components', 'Windows components', null, 'e.g. vcredist2022_arm64'),
          toggle('force_ssbs', 'Force SSBS', false),
        ],
      ],
      [
        'Graphics Drivers',
        [
          select(
            'gpu_driver_mode',
            'How drivers are chosen',
            [
              ['auto', 'Auto'],
              ['manual', 'Matched pair'],
              ['mix', 'Mix and match'],
            ],
            'auto',
          ),
          select(
            'tp_ubwc_mode',
            'UBWC compatibility',
            [
              ['auto', 'Auto'],
              ['on', 'On'],
              ['off', 'Off'],
            ],
            'auto',
          ),
          // On by default on Mali GPUs only.
          toggle('vk_bridge', 'Mali bridge', null),
          toggle('venus', 'Mali (Venus)', false),
          toggle('vk_bridge_safe', 'Mali bridge safe mode', true),
          select(
            'bridge_proton_dxvk',
            'Mali bridge DXVK',
            [
              ['false', 'Automatic'],
              ['true', "Proton's own"],
            ],
            'false',
          ),
        ],
      ],
      [
        'Texture Filtering',
        [
          select(
            'texture_anisotropy',
            'Anisotropic filtering',
            [
              ['0', 'Off'],
              ['2', '2x'],
              ['4', '4x'],
              ['8', '8x'],
              ['16', '16x'],
            ],
            '0',
          ),
          select(
            'texture_lod_bias',
            'Texture sharpness',
            [
              ['0', 'Off'],
              ['auto', 'Auto (match scaling)'],
              ['-0.25', '-0.25'],
              ['-0.5', '-0.5'],
              ['-0.75', '-0.75'],
              ['-1.0', '-1.0'],
            ],
            '0',
          ),
        ],
      ],
      [
        'Display',
        [
          text(
            'display_resolution',
            'Resolution',
            '720p',
            '720p | 900p | 1080p | screen | follow | follow/1.5 | follow/2 | follow/3 | 1280x800',
          ),
          select(
            'upscaler',
            'Scaling filter',
            [
              ['2', 'Nearest'],
              ['0', 'Linear'],
              ['4', 'AMD FSR 1'],
              ['3', 'Snapdragon GSR'],
              ['8', 'Snapdragon GSR (quality)'],
              ['7', 'NVIDIA NIS'],
              ['6', 'Sharpen only'],
            ],
            '2',
          ),
          range('upscale_sharpness', 'Filter sharpness', { min: 0, max: 100, unit: '%' }, 75),
          select(
            'stretch16x9',
            '16:9 game fit',
            [
              ['false', 'Keep proportions'],
              ['true', 'Stretch to display'],
            ],
            'false',
          ),
          select(
            'integer_scaling',
            'Integer scaling',
            [
              ['false', 'Fit'],
              ['true', 'Integer'],
            ],
            'false',
          ),
          toggle('zero_copy', 'Zero-copy presentation', true),
          toggle('producer_acquire_fences', 'Direct game frames (experimental)', false),
          toggle('hdr', 'HDR10 output', false),
        ],
      ],
      [
        'Frame Generation',
        [
          // DroidDeck's slider starts at 15, which means Off.
          range('fps_limit', 'Frame limit (15 = Off)', { min: 15, max: 165, unit: 'FPS' }, 15),
          select(
            'frame_gen_engine',
            'Frame generation',
            [
              ['off', 'Off'],
              ['lsfg', 'LSFG'],
              ['ddfg', 'DDFG'],
              ['zerofg', 'ZeroFG'],
            ],
            'off',
          ),
          select(
            'frame_gen_multiplier',
            'Multiplier',
            [
              ['2', '2×'],
              ['3', '3×'],
              ['4', '4×'],
            ],
            '2',
          ),
          select(
            'frame_gen_target',
            'LSFG Adaptive',
            [
              ['0', 'Off (use the multiplier)'],
              ['120', 'LSFG Adaptive 120'],
              ['90', 'LSFG Adaptive 90'],
              ['60', 'LSFG Adaptive 60'],
            ],
            '0',
          ),
          toggle('frame_gen_npu', 'Use the NPU', false),
          toggle('frame_gen_pacer', 'ZeroPacer', false),
          toggle('black_frame_insertion', 'Black frame insertion', false),
          toggle('low_latency', 'Low latency mode', true),
        ],
      ],
      [
        'Performance',
        [
          toggle('client_cpus_override', "Override Steam's core choice", false),
          text('client_cpus', 'Client cores', null, 'e.g. 0-3'),
          text('game_cpus', 'Game cores', null, 'e.g. 4-7'),
          toggle('pace_cores', 'Save power on steady games', true),
          toggle('gl_thread', 'Threaded GL', true),
          toggle('zink_lazy', 'Zink: lazy descriptors', true),
          toggle('no_gl_error', 'Skip GL error checks', true),
          toggle('gamescope_realtime', 'gamescope: realtime GPU queue', false),
          toggle('gpu_clock_pin', 'Hold the GPU at its top clock', false),
          toggle('shader_prep_manual', 'Prepare shaders manually', false),
          toggle('tu_sysmem', 'Turnip: sysmem rendering', true),
          toggle('no_xalia', "Skip Steam's xalia helper", true),
          toggle('cursor_composite', 'Draw the cursor inside gamescope', true),
        ],
      ],
      [
        'Power',
        [
          toggle('power_enabled', 'Manage power for games', false),
          select(
            'power_mode',
            'Power mode',
            [
              ['AUTO', 'Cool / Even / Max'],
              ['CUSTOM', 'Custom'],
            ],
            'AUTO',
          ),
          select(
            'power_bias',
            'Cool / Even / Max',
            [
              ['COOL', 'Cool'],
              ['EVEN', 'Even'],
              ['MAX', 'Max'],
            ],
            'COOL',
          ),
          select(
            'power_fps',
            'Frame target',
            ['30', '40', '45', '60', '90', '120'].map((value) => [value, value] as const),
            '60',
          ),
          select(
            'power_batt',
            'Keep the battery under',
            ['38', '40', '42', '44'].map((value) => [value, `${value} °C`] as const),
            null,
          ),
          range('power_budget', 'Power budget', { min: 0, max: 100, unit: '%' }, 100),
          select(
            'power_perf',
            'Device performance mode',
            [
              ['0', 'Standard'],
              ['1', 'Performance'],
              ['2', 'High'],
            ],
            null,
          ),
          select(
            'power_fan',
            'Fan mode',
            [
              ['STOCK', 'Stock'],
              ['QUIET', 'Quiet'],
              ['SMART', 'Smart'],
              ['SPORT', 'Sport'],
              ['STEADY', 'Steady'],
              ['CURVE', 'Curve'],
            ],
            'STOCK',
          ),
        ],
      ],
      [
        'Controller and Audio',
        [
          select(
            'steam_controller',
            'Controller',
            [
              ['deck', 'Steam Deck controller'],
              ['steamcontroller', 'Steam Controller'],
              ['dualshock4', 'DualShock 4'],
              ['dualsense', 'DualSense'],
              ['xbox360', 'Xbox 360 controller'],
              ['none', 'None'],
            ],
            'deck',
          ),
          toggle('direct_audio', 'DirectAudio for games', true),
        ],
      ],
      [
        'Steam Client',
        [
          select(
            'steam_client_arch',
            'Steam client',
            [
              ['arm64', 'ARM64'],
              ['x86_64', 'x86-64'],
            ],
            'arm64',
          ),
          toggle('shader_precache', 'Shader pre-caching', true),
          toggle('valve_proton_on_demand', 'Valve Proton only when needed', true),
        ],
      ],
    ]),
  },
]
