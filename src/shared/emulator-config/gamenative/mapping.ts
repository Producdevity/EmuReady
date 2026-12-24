import { answerTable, type ConfigValue, parseFlag } from '@/shared/emulator-config/answers'

interface GameNativeMapping {
  key: string
  /** Returns undefined for an answer GameNative has no value for. */
  toConfig: (answer: unknown) => ConfigValue | undefined
  /** Returns undefined for a value the form has no answer for. */
  fromConfig: (value: unknown) => ConfigValue | undefined
}

const NAMED_RESOLUTIONS = new Map([
  ['720p', '1280x720'],
  ['1080p', '1920x1080'],
])

/** Accepts labels such as "1280 x 720 (16:9)". */
function toScreenSize(answer: unknown): string | undefined {
  const text = String(answer).trim().toLowerCase()
  const size = text.match(/(\d+)\s*x\s*(\d+)/)
  return size ? `${size[1]}x${size[2]}` : NAMED_RESOLUTIONS.get(text)
}

const ENV_VARIABLE = /(?:^|\s)(\w+)[ \t]*=(?:[ \t]+(?!\w+\s*=))?("[^"\n]*"|(?:\\ |[^\s"])*)/g

/** The answer is free text, so only its NAME=value pairs are kept. */
function toEnvVars(answer: unknown): string | undefined {
  const variables = Array.from(String(answer).matchAll(ENV_VARIABLE), ([, name, value]) => {
    const plainValue = value.startsWith('"')
      ? value.replaceAll('"', '').replaceAll(' ', '\\ ')
      : value.replace(/[,;]+$/, '')
    return `${name}=${plainValue}`
  })
  return variables.length > 0 ? variables.join(' ') : undefined
}

/** Keeps an answer only when it looks like something GameNative accepts for the setting. */
function textMatching(pattern: RegExp) {
  return (answer: unknown) => {
    const text = String(answer).trim()
    return pattern.test(text) ? text : undefined
  }
}

const wineVersions = answerTable({ 'proton-11.0.-1-arm64ec-1': 'proton-11.0-1-arm64ec-1' })

const graphicsDrivers = answerTable({
  'Vortek (Universal)': 'vortek',
  'Turnip (Adreno)': 'turnip',
  'VirGL (Universal)': 'virgl',
  'Adreno (Adreno)': 'adreno',
  'SD 8 Elite (SD 8 Elite)': 'sd-8-elite',
  Wrapper: 'wrapper',
  'Wrapper-v2': 'wrapper-v2',
  'Wrapper-leegao': 'wrapper-leegao',
  'Wrapper-legacy': 'wrapper-legacy',
})

/** Older reports add a version to the name, such as "Turnip (Adreno) 25.2.0". */
function toGraphicsDriver(answer: unknown): string | undefined {
  const olderName = String(answer)
    .match(/vortek|turnip|virgl/i)?.[0]
    .toLowerCase()
  return graphicsDrivers.toConfig(answer) ?? olderName
}

export const GAMENATIVE_FIELD_MAPPINGS: ReadonlyMap<string, GameNativeMapping> = new Map<
  string,
  GameNativeMapping
>([
  ['resolution', { key: 'screenSize', toConfig: toScreenSize, fromConfig: String }],
  [
    'graphics_driver',
    {
      key: 'graphicsDriver',
      toConfig: toGraphicsDriver,
      fromConfig: graphicsDrivers.fromConfig,
    },
  ],
  ['env_variables', { key: 'envVars', toConfig: toEnvVars, fromConfig: String }],
  [
    'dx_wrapper',
    {
      key: 'dxwrapper',
      ...answerTable({
        WineD3D: 'wined3d',
        DXVK: 'dxvk',
        VKD3D: 'vkd3d',
        'CNC DDraw': 'cnc-ddraw',
      }),
    },
  ],
  [
    'audio_driver',
    {
      key: 'audioDriver',
      ...answerTable({ alsa: 'alsa', pulse: 'pulseaudio' }, { PulseAudio: 'pulseaudio' }),
    },
  ],
  ['exec_arguments', { key: 'execArgs', toConfig: textMatching(/^[-+%/]+\w/), fromConfig: String }],
  [
    'startup_selection',
    {
      key: 'startupSelection',
      ...answerTable({
        'Normal (Load all services)': 0,
        'Essential (Load only essential services)': 1,
        'Aggressive (Stop services on startup)': 2,
      }),
    },
  ],
  [
    'box64_version',
    { key: 'box64Version', toConfig: textMatching(/^\d+\.\d+/), fromConfig: String },
  ],
  [
    'box64_preset',
    {
      key: 'box64Preset',
      ...answerTable({
        stability: 'STABILITY',
        compatibility: 'COMPATIBILITY',
        intermediate: 'INTERMEDIATE',
        performance: 'PERFORMANCE',
        unity: 'UNITY',
        unity_mono_bleeding_edge: 'UNITY_MONO_BLEEDING_EDGE',
        denuvo: 'DENUVO',
      }),
    },
  ],
  [
    'container_variant',
    { key: 'containerVariant', ...answerTable({ bionic: 'bionic', glibc: 'glibc' }) },
  ],
  [
    'wine_version',
    {
      key: 'wineVersion',
      toConfig: (answer) =>
        wineVersions.toConfig(answer) ?? textMatching(/^(proton|wine)-/)(answer),
      fromConfig: (value) => wineVersions.fromConfig(value) ?? String(value),
    },
  ],
  ['32_bit_emulator', { key: 'emulator', ...answerTable({ fex: 'FEXCore', box: 'Box64' }) }],
  [
    'steam_type',
    {
      key: 'steamType',
      ...answerTable({ normal: 'normal', light: 'light', ultra_light: 'ultralight' }),
    },
  ],
  [
    'fex_core_version',
    { key: 'fexcoreVersion', toConfig: textMatching(/^\d{4}(-[\w-]+)?$/), fromConfig: String },
  ],
  [
    'fex_core_preset',
    {
      key: 'fexcorePreset',
      ...answerTable({
        stability: 'STABILITY',
        compatibility: 'COMPATIBILITY',
        intermediate: 'INTERMEDIATE',
        performance: 'PERFORMANCE',
        extreme: 'EXTREME',
        denuvo: 'DENUVO',
      }),
    },
  ],
  ['use_steam_input', { key: 'useSteamInput', toConfig: parseFlag, fromConfig: parseFlag }],
  ['enable_x_input_api', { key: 'enableXInput', toConfig: parseFlag, fromConfig: parseFlag }],
  ['enable_direct_input_api', { key: 'enableDInput', toConfig: parseFlag, fromConfig: parseFlag }],
  [
    'direct_input_mapper_type',
    { key: 'dinputMapperType', ...answerTable({ standard: 1, xinput_mapper: 2 }) },
  ],
])
