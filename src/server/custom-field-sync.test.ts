import { describe, expect, it } from 'vitest'
import { CustomFieldType } from '@orm'
import { defineCustomFieldConfig } from '../../prisma/seeders/custom-fields/config'
import { CUSTOM_FIELD_CONFIGS } from '../../prisma/seeders/custom-fields/emulators'
import { type ExistingEmulator, planCustomFieldSync } from '../../prisma/seeders/custom-fields/sync'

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

  it('refuses to drop an option a report chose', () => {
    const answered = new Map([[field.name, new Set([extraOption.value])]])
    expect(() =>
      planCustomFieldSync(existingWith([...field.options, extraOption], 1), config, answered),
    ).toThrow(`cannot remove options from ${field.name} because reports use it`)
  })

  it('drops an option no report chose from a field that reports use', () => {
    const answered = new Map([[field.name, new Set([field.options[0]?.value ?? ''])]])
    const plan = planCustomFieldSync(
      existingWith([...field.options, extraOption], 1),
      config,
      answered,
    )
    expect(plan.fieldsToUpdate).toMatchObject([{ changes: [{ attribute: 'options' }] }])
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

type ExistingField = ExistingEmulator['customFieldDefinitions'][number]

function storedField(name: string, overrides: Partial<ExistingField> = {}): ExistingField {
  return {
    id: `id-${name}`,
    name,
    label: name,
    type: CustomFieldType.TEXT,
    category: null,
    options: null,
    defaultValue: null,
    placeholder: null,
    rangeMin: null,
    rangeMax: null,
    rangeUnit: null,
    rangeDecimals: null,
    isRequired: false,
    displayOrder: 0,
    categoryOrder: 0,
    _count: { listingValues: 0, pcListingValues: 0 },
    ...overrides,
  }
}

function stored(fields: ExistingField[]): ExistingEmulator {
  return {
    id: 'emulator',
    name: 'Example',
    customFieldCategories: [],
    customFieldDefinitions: fields,
  }
}

describe('custom field sync with older stored fields', () => {
  it('bounds a range that reports use and that has no bounds yet', () => {
    const scale = storedField('scale', {
      type: CustomFieldType.RANGE,
      defaultValue: '1',
      _count: { listingValues: 4, pcListingValues: 0 },
    })
    const plan = planCustomFieldSync(
      stored([scale]),
      defineCustomFieldConfig([
        [
          null,
          [
            {
              name: 'scale',
              label: 'scale',
              type: CustomFieldType.RANGE,
              rangeMin: 0,
              rangeMax: 100,
              defaultValue: 1,
            },
          ],
        ],
      ]),
    )
    expect(plan.fieldsToUpdate).toMatchObject([
      { changes: [{ attribute: 'rangeMin' }, { attribute: 'rangeMax' }] },
    ])
  })

  it('ignores attributes the field type does not use', () => {
    const resolution = storedField('resolution', {
      type: CustomFieldType.SELECT,
      options: [{ value: '1', label: '1x' }],
      placeholder: '1x',
    })
    const plan = planCustomFieldSync(
      stored([resolution]),
      defineCustomFieldConfig([
        [
          null,
          [
            {
              name: 'resolution',
              label: 'resolution',
              type: CustomFieldType.SELECT,
              options: [{ value: '1', label: '1x' }],
            },
          ],
        ],
      ]),
    )
    expect(plan.fieldsToUpdate).toEqual([])
  })
})

describe('custom field sync order', () => {
  const config = defineCustomFieldConfig([
    [null, ['first', 'second'].map((name) => ({ name, label: name, type: CustomFieldType.TEXT }))],
  ])

  it('reports no order change when only the stored numbers differ', () => {
    const plan = planCustomFieldSync(
      stored([
        storedField('first', { displayOrder: 7 }),
        storedField('second', { displayOrder: 9 }),
      ]),
      config,
    )
    expect(plan.orderChanged).toBe(false)
  })

  it('reports an order change when the form would show another order', () => {
    const plan = planCustomFieldSync(
      stored([
        storedField('first', { displayOrder: 2 }),
        storedField('second', { displayOrder: 1 }),
      ]),
      config,
    )
    expect(plan.orderChanged).toBe(true)
  })
})
