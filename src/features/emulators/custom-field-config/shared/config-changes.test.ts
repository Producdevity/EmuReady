import { expect, it } from 'vitest'
import { getConfigChanges } from './config-changes'
import { CustomFieldConfigSchema } from './config.schemas'

const ID = '00000000-0000-4000-a000-00000000000'

function config(fields: object[], categories: object[] = []) {
  return CustomFieldConfigSchema.parse({ version: 1, categories, fields })
}

it('names what a save adds, changes and deletes', () => {
  const before = config(
    [
      { id: `${ID}1`, name: 'driver', label: 'Driver', type: 'TEXT' },
      { id: `${ID}2`, name: 'accuracy', label: 'Accuracy', type: 'TEXT' },
      { id: `${ID}3`, name: 'debug', label: 'Debug', type: 'TEXT' },
    ],
    [{ id: `${ID}4`, name: 'Graphics' }],
  )
  const after = config(
    [
      { id: `${ID}1`, name: 'driver_version', label: 'Driver version', type: 'TEXT' },
      { name: 'accuracy', label: 'Accuracy', type: 'TEXT' },
      { name: 'resolution', label: 'Resolution', type: 'TEXT' },
    ],
    [{ name: 'Audio' }],
  )

  expect(getConfigChanges(before, after)).toEqual({
    added: ['Resolution', 'group Audio'],
    changed: ['Driver version'],
    deleted: ['Debug', 'group Graphics'],
  })
})

it('names a new order', () => {
  const driver = { id: `${ID}1`, name: 'driver', label: 'Driver', type: 'TEXT' }
  const accuracy = { id: `${ID}2`, name: 'accuracy', label: 'Accuracy', type: 'TEXT' }

  expect(getConfigChanges(config([driver, accuracy]), config([accuracy, driver]))).toEqual({
    added: [],
    changed: ['order of settings'],
    deleted: [],
  })
})
