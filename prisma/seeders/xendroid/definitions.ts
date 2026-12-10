import { z } from 'zod'
import {
  CustomFieldConfigSchema,
  type ConfigField,
  type CustomFieldConfig,
} from '@/features/emulators/custom-field-config/shared/config.schemas'
import { CustomFieldType } from '@orm'
import xendroidPlusUpstream from './xendroid-plus.upstream.json'
import xendroidUpstream from './xendroid.upstream.json'

// Every setting in the emulator's settings screens, in screen order, at the recorded commit.
// `default` is what a fresh install uses: the bundled default_config.toml value, or the native
// default when the file omits the key. `appDefault` is set where the settings screen disagrees.
const UpstreamSettingSchema = z
  .object({
    screen: z.string().min(1),
    section: z.string().min(1),
    key: z.string().min(1),
    label: z.string().min(1),
    type: z.enum(['bool', 'int', 'double', 'string']).nullable(),
    control: z.enum(['toggle', 'list', 'slider', 'text', 'action']),
    options: z.array(z.tuple([z.string(), z.string().min(1)])).optional(),
    min: z.number().optional(),
    max: z.number().optional(),
    unit: z.string().optional(),
    placeholder: z.string().optional(),
    default: z.string().optional(),
    defaultSource: z.enum(['template', 'native']).optional(),
    appDefault: z.string().optional(),
  })
  .strict()

const UpstreamSnapshotSchema = z
  .object({
    emulator: z.string().min(1),
    repository: z.string().url(),
    release: z.string().min(1),
    commit: z.string().regex(/^[a-f0-9]{40}$/),
    settings: z.array(UpstreamSettingSchema),
  })
  .strict()

export type UpstreamSetting = z.output<typeof UpstreamSettingSchema>
export type UpstreamSnapshot = z.output<typeof UpstreamSnapshotSchema>

export const XENDROID_UPSTREAM_SNAPSHOTS: UpstreamSnapshot[] = [
  UpstreamSnapshotSchema.parse(xendroidUpstream),
  UpstreamSnapshotSchema.parse(xendroidPlusUpstream),
]

export const XENDROID_EXCLUDED_SETTINGS = {
  'One-off action, not a stored setting': ['vulkan_lib_path', 'dump_session_logs'],
  'Logging, tracing or debugging': [
    'break_condition_truncate',
    'break_on_start',
    'ffmpeg_verbose',
    'flush_log',
    'guest_scheduler_stats',
    'kernel_cert_monitor',
    'kernel_debug_monitor',
    'kernel_pix',
    'log_delay_collapse_rejects',
    'log_guest_driven_gpu_register_written_values',
    'log_high_frequency_kernel_calls',
    'log_level',
    'log_mask',
    'log_ringbuffer_kickoff_initiator_bts',
    'log_safepoint_pc',
    'log_sessions_keep',
    'log_string_format_kernel_calls',
    'show_debug_overlay',
    'staging_mode',
    'trace_function_coverage',
    'trace_function_references',
    'trace_gpu_stream',
    'validate_hir',
    'vulkan_log_debug_messages',
    'vulkan_renderdoc_capture',
    'vulkan_validation',
  ],
  'Personal preference': [
    'achievement_notification_position_by_game',
    'guide_button',
    'left_stick_deadzone_percentage',
    'mute',
    'right_stick_deadzone_percentage',
    'show_achievement_notification',
    'show_touch_overlay',
    'user_country',
    'user_language',
    'vibration',
    'volume',
    'xmp_default_volume',
  ],
  'Path or address of one device': [
    'content_loose_dirs',
    'content_root_secondary',
    'systemlink_peers',
  ],
  'No usable alternative to the default': ['gpu', 'hid'],
  'Not read by the emulator core': ['readback_memexport'],
}

// The core stores an empty string for these and treats it exactly like the option below.
const EMPTY_DEFAULT_EQUIVALENTS: Record<string, string> = {
  postprocess_antialiasing: 'none',
  postprocess_scaling_and_sharpening: 'bilinear',
}

const REPORT_CATEGORY = 'Report Details'

const EMULATOR_VERSION_PLACEHOLDERS: Record<string, string> = {
  XenDroid: '0b11201',
  'Xendroid+': '0.5.0',
}

type FieldInput = Pick<ConfigField, 'name' | 'label' | 'type'> &
  Partial<Omit<ConfigField, 'category' | 'displayOrder' | 'categoryOrder'>>

function buildReportFields(emulator: string): FieldInput[] {
  return [
    {
      name: 'emulator_version',
      label: 'Emulator Version',
      type: CustomFieldType.TEXT,
      isRequired: true,
      placeholder: EMULATOR_VERSION_PLACEHOLDERS[emulator],
    },
    {
      name: 'dynamic_driver_version',
      label: 'Driver Version',
      type: CustomFieldType.TEXT,
      isRequired: true,
    },
    { name: 'game_version', label: 'Game Version', type: CustomFieldType.TEXT },
    { name: 'average_fps', label: 'Average FPS', type: CustomFieldType.TEXT },
    { name: 'media_url', label: 'Screenshots, Blog Post, etc', type: CustomFieldType.URL },
    { name: 'youtube', label: 'YouTube', type: CustomFieldType.URL },
  ]
}

// Field names must be lowercase. Only `use_50Hz_mode` differs from its native key; the snapshot
// keeps the exact key and section.
export function toFieldName(setting: Pick<UpstreamSetting, 'key'>) {
  return setting.key.toLowerCase()
}

function findOptionValue(setting: UpstreamSetting, options: [string, string][]) {
  const value = setting.default || EMPTY_DEFAULT_EQUIVALENTS[setting.key]
  const option =
    options.find(([optionValue]) => optionValue === value) ??
    options.find(([optionValue]) => Math.abs(Number(optionValue) - Number(value)) < 1e-6)
  if (!option) throw new Error(`${setting.key}: default "${setting.default}" is not an option`)
  return option[0]
}

function buildSettingField(setting: UpstreamSetting): FieldInput {
  const base = { name: toFieldName(setting), label: setting.label }
  const options = setting.options ?? []

  switch (setting.control) {
    case 'toggle':
      return { ...base, type: CustomFieldType.BOOLEAN, defaultValue: setting.default === 'true' }
    case 'slider':
      return {
        ...base,
        type: CustomFieldType.RANGE,
        defaultValue: Number(setting.default),
        rangeMin: setting.min,
        rangeMax: setting.max,
        rangeUnit: setting.unit ?? null,
        rangeDecimals: 0,
      }
    case 'list':
      // Select options cannot have an empty value, so a list that offers one becomes free text.
      if (options.some(([value]) => value === '')) {
        return {
          ...base,
          type: CustomFieldType.TEXT,
          defaultValue: setting.default,
          placeholder: options.flatMap(([value]) => value || []).join(' | '),
        }
      }
      return {
        ...base,
        type: CustomFieldType.SELECT,
        defaultValue: findOptionValue(setting, options),
        options: options.map(([value, label]) => ({ value, label })),
      }
    case 'text':
      return {
        ...base,
        type: CustomFieldType.TEXT,
        defaultValue: setting.default,
        placeholder: setting.placeholder ?? null,
      }
    case 'action':
      throw new Error(`${setting.key}: an action cannot be a custom field`)
  }
}

export function buildCustomFieldConfig(snapshot: UpstreamSnapshot): CustomFieldConfig {
  const excluded = new Set(Object.values(XENDROID_EXCLUDED_SETTINGS).flat())
  const groups = new Map([[REPORT_CATEGORY, buildReportFields(snapshot.emulator)]])
  for (const setting of snapshot.settings) {
    if (excluded.has(setting.key)) continue
    const fields = groups.get(setting.screen) ?? []
    groups.set(setting.screen, [...fields, buildSettingField(setting)])
  }

  return CustomFieldConfigSchema.parse({
    version: 1,
    categories: [...groups.keys()].map((name, displayOrder) => ({ name, displayOrder })),
    fields: [...groups]
      .flatMap(([category, fields]) =>
        fields.map((field, categoryOrder) => ({ ...field, category, categoryOrder })),
      )
      .map((field, displayOrder) => ({ ...field, displayOrder })),
  })
}
