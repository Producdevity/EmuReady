import { answerTable, parseFlag, type ConfigValue } from './answers'

export type IniSections = ReadonlyMap<string, ReadonlyMap<string, string>>

export interface IniMapping<Section extends string> {
  section: Section
  key: string
  /** Returns undefined for an answer the emulator has no value for. */
  toConfig: (answer: unknown) => ConfigValue | undefined
  /** Returns undefined for a value the form has no answer for. */
  fromConfig: (value: string) => ConfigValue | undefined
}

export function parseIni(raw: string): IniSections {
  const sections = new Map<string, Map<string, string>>()
  let current = new Map<string, string>()

  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (trimmed === '' || trimmed.startsWith(';') || trimmed.startsWith('#')) continue

    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      const name = trimmed.slice(1, -1).trim()
      current = sections.get(name) ?? new Map()
      sections.set(name, current)
      continue
    }

    const equalsIndex = trimmed.indexOf('=')
    if (equalsIndex === -1) continue
    current.set(trimmed.slice(0, equalsIndex).trim(), trimmed.slice(equalsIndex + 1).trim())
  }

  return sections
}

export function choice<Section extends string>(
  section: Section,
  key: string,
  values: Record<string, number>,
  formerAnswers?: Record<string, number>,
): IniMapping<Section> {
  return { section, key, ...answerTable(values, formerAnswers) }
}

export function flag<Section extends string>(section: Section, key: string): IniMapping<Section> {
  return { section, key, toConfig: parseFlag, fromConfig: parseFlag }
}

/** A whole number setting. Values outside the form's range have no answer. */
export function wholeNumber<Section extends string>(
  section: Section,
  key: string,
  range: { min: number; max: number },
): IniMapping<Section> {
  function parse(value: unknown): number | undefined {
    const text = String(value).trim()
    if (!/^-?\d+$/.test(text)) return undefined
    const number = Number(text)
    return number >= range.min && number <= range.max ? number : undefined
  }
  return { section, key, toConfig: parse, fromConfig: parse }
}
