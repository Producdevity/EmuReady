import { describe, expect, it } from 'vitest'
import { CustomFieldType } from '@orm'
import { type ExistingEmulator, planCustomFieldSync } from '../../prisma/seeders/custom-fields/sync'
import { CUSTOM_FIELD_CONFIGS } from '../../prisma/seeders/customFieldConfigsSeeder'

function hakuxSelectField() {
  const hakux = CUSTOM_FIELD_CONFIGS.find((item) => item.emulator === 'hakuX')?.config
  const field = hakux?.fields.find((item) => item.type === CustomFieldType.SELECT)
  if (!hakux || !field) throw new Error('hakuX has no select field')
  return { config: { ...hakux, fields: [field] }, field }
}

const { config, field } = hakuxSelectField()

function existingWith(options: typeof field.options, reports: number): ExistingEmulator {
  return {
    id: 'emulator',
    name: 'hakuX',
    customFieldCategories: [],
    customFieldDefinitions: [
      {
        ...field,
        id: '00000000-0000-4000-8000-000000000001',
        category: field.category === null ? null : { name: field.category },
        options,
        _count: { listingValues: reports, pcListingValues: 0 },
      },
    ],
  }
}

describe('custom field sync', () => {
  const extraOption = { value: 'admin_added', label: 'Added by an admin' }

  it('refuses to drop an option that reports may hold', () => {
    expect(() =>
      planCustomFieldSync(existingWith([...field.options, extraOption], 1), config),
    ).toThrow(`cannot remove options from ${field.name} because reports use it`)
  })

  it('drops options of a field no report uses', () => {
    const plan = planCustomFieldSync(existingWith([...field.options, extraOption], 0), config)
    expect(plan.fieldsToUpdate).toMatchObject([{ changes: [{ attribute: 'options' }] }])
  })

  it('adds options to a field that reports use', () => {
    const plan = planCustomFieldSync(existingWith(field.options.slice(0, 1), 3), config)
    expect(plan.fieldsToUpdate).toMatchObject([{ changes: [{ attribute: 'options' }] }])
  })
})
