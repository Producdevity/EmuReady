import {
  type CustomFieldLayoutRecord,
  type ManagedCustomFieldRecord,
} from '@/features/emulators/custom-field-definitions/server/persistence/definition.prisma'
import {
  type CustomFieldInput,
  type CustomFieldOutput,
} from '@/features/emulators/custom-field-definitions/shared/definition.schemas'
import { CustomFieldType } from '@orm'

export const EMULATOR_ID = '00000000-0000-4000-a000-000000000001'
export const FIELD_ID = '00000000-0000-4000-a000-000000000002'
export const OTHER_FIELD_ID = '00000000-0000-4000-a000-000000000003'
export const CATEGORY_ID = '00000000-0000-4000-a000-000000000004'

export function customFieldInput(overrides: Partial<CustomFieldInput> = {}): CustomFieldInput {
  return {
    name: 'resolution',
    label: 'Resolution',
    type: CustomFieldType.RANGE,
    options: [],
    defaultValue: 50,
    placeholder: null,
    rangeMin: 0,
    rangeMax: 100,
    rangeUnit: '%',
    rangeDecimals: 0,
    isRequired: false,
    categoryId: null,
    ...overrides,
  }
}

export function customField(overrides: Partial<CustomFieldOutput> = {}): CustomFieldOutput {
  return {
    id: FIELD_ID,
    emulatorId: EMULATOR_ID,
    ...customFieldInput(),
    displayOrder: 0,
    categoryOrder: 0,
    emulator: { name: 'Eden' },
    category: null,
    ...overrides,
  }
}

export function managedRecord(
  overrides: Partial<ManagedCustomFieldRecord> = {},
): ManagedCustomFieldRecord {
  return {
    ...customField(),
    options: null,
    emulator: { name: 'Eden', verifiedDevelopers: [] },
    _count: { listingValues: 0, pcListingValues: 0 },
    ...overrides,
  }
}

export function layoutRecord(): CustomFieldLayoutRecord {
  return {
    verifiedDevelopers: [],
    customFieldCategories: [{ id: CATEGORY_ID }],
    customFieldDefinitions: [
      { id: FIELD_ID, categoryId: null, displayOrder: 4, categoryOrder: 0 },
      { id: OTHER_FIELD_ID, categoryId: CATEGORY_ID, displayOrder: 7, categoryOrder: 2 },
    ],
  }
}
