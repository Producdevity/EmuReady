import {
  AZAHAR_FIELD_MAPPINGS,
  AZAHAR_SECTIONS,
  type AzaharSection,
} from '@/shared/emulator-config/azahar/mapping'
import { isCustomFieldValueEmpty } from '@/utils/custom-fields'
import type { CustomFieldAnswer } from '@/server/utils/emulator-config/answers'
import type { ConfigValue } from '@/shared/emulator-config/answers'

export function exportAzaharConfig(customFieldValues: readonly CustomFieldAnswer[]): string {
  const sections = new Map<AzaharSection, Map<string, ConfigValue>>(
    AZAHAR_SECTIONS.map((section) => [section, new Map()]),
  )

  for (const { customFieldDefinition, value } of customFieldValues) {
    if (isCustomFieldValueEmpty(value)) continue

    const mapping = AZAHAR_FIELD_MAPPINGS.get(customFieldDefinition.name)
    const setting = mapping?.toConfig(value)
    if (mapping && setting !== undefined) sections.get(mapping.section)?.set(mapping.key, setting)
  }

  return [...sections]
    .filter(([, settings]) => settings.size > 0)
    .map(([section, settings]) =>
      [`[${section}]`, ...Array.from(settings, ([key, setting]) => `${key}=${setting}`)].join('\n'),
    )
    .join('\n\n')
}
