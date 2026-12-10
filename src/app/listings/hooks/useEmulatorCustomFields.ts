import { useMemo } from 'react'
import { api } from '@/lib/api'
import { type CustomFieldDefinitionWithOptions } from '@/utils/custom-field-validation'
import { parseCustomFieldOptions } from '@/utils/custom-fields'

export function useEmulatorCustomFields(emulatorId: string) {
  const query = api.customFieldDefinitions.getByEmulator.useQuery(
    { emulatorId },
    { enabled: emulatorId !== '', refetchOnWindowFocus: false, refetchOnReconnect: false },
  )
  const definitions = query.data

  const fields = useMemo(
    () =>
      (definitions ?? []).map(
        (field): CustomFieldDefinitionWithOptions => ({
          ...field,
          parsedOptions: parseCustomFieldOptions(field),
          defaultValue: toDefaultValue(field.defaultValue),
        }),
      ),
    [definitions],
  )

  return {
    fields,
    emulatorName: definitions?.[0]?.emulator.name,
    isLoading: emulatorId !== '' && query.isPending,
    isReady: query.isSuccess && !query.isFetching,
  }
}

function toDefaultValue(value: unknown): string | number | boolean | null {
  const isPrimitive =
    typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
  return isPrimitive ? value : null
}
