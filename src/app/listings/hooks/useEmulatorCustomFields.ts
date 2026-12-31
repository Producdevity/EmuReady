import { useMemo } from 'react'
import { api } from '@/lib/api'
import { type RouterOutput } from '@/types/trpc'
import { type CustomFieldDefinitionWithOptions } from '@/utils/custom-field-validation'
import { CustomFieldType } from '@orm'

export function toSettingFields(
  definitions: RouterOutput['customFieldDefinitions']['getByEmulator'],
): CustomFieldDefinitionWithOptions[] {
  return definitions.map((field) => ({
    ...field,
    parsedOptions: field.type === CustomFieldType.SELECT ? field.options : undefined,
  }))
}

export function useEmulatorCustomFields(emulatorId: string) {
  const query = api.customFieldDefinitions.getByEmulator.useQuery(
    { emulatorId },
    { enabled: emulatorId !== '', refetchOnWindowFocus: false, refetchOnReconnect: false },
  )
  const definitions = query.data

  const fields = useMemo(() => toSettingFields(definitions ?? []), [definitions])

  return {
    fields,
    emulatorName: definitions?.[0]?.emulator.name,
    isLoading: emulatorId !== '' && query.isPending,
    isReady: query.isSuccess && !query.isFetching,
  }
}
