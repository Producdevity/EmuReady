export type EdenSettingValue = string | number | boolean

export interface EdenConfigValue {
  /** Eden ignores `value` and uses the person's own global setting while this is true. */
  use_global: boolean
  default?: boolean
  value: EdenSettingValue
}

export type EdenConfigSection =
  | 'Controls'
  | 'Core'
  | 'Cpu'
  | 'Renderer'
  | 'Audio'
  | 'System'
  | 'Linux'
  | 'GpuDriver'

export type EdenConfig = Record<EdenConfigSection, Record<string, EdenConfigValue>>
