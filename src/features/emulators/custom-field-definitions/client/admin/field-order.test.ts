import { describe, expect, it } from 'vitest'
import { applyFieldOrder, getCategoryFields, moveField } from './field-order'

const fields = [
  { id: 'c', categoryId: null, categoryOrder: 2 },
  { id: 'a', categoryId: null, categoryOrder: 0 },
  { id: 'b', categoryId: null, categoryOrder: 1 },
  { id: 'x', categoryId: 'graphics', categoryOrder: 0 },
  { id: 'y', categoryId: 'graphics', categoryOrder: 1 },
]

describe('moving a custom field', () => {
  it.each([
    ['down', 'a', 'c', ['b', 'c', 'a']],
    ['up', 'c', 'a', ['c', 'a', 'b']],
  ])('moves a field %s within its category', (_direction, fieldId, overFieldId, fieldIds) => {
    expect(moveField(fields, fieldId, { categoryId: null, overFieldId })).toEqual({
      categoryId: null,
      fieldIds,
    })
  })

  it('inserts a field before the one it is dropped on in another category', () => {
    expect(moveField(fields, 'a', { categoryId: 'graphics', overFieldId: 'y' })).toEqual({
      categoryId: 'graphics',
      fieldIds: ['x', 'a', 'y'],
    })
  })

  it('adds a field to the end when it is dropped on a category', () => {
    expect(moveField(fields, 'a', { categoryId: 'graphics' })?.fieldIds).toEqual(['x', 'y', 'a'])
    expect(moveField(fields, 'a', { categoryId: 'empty' })?.fieldIds).toEqual(['a'])
  })

  it('does nothing when the field stays where it is', () => {
    expect(moveField(fields, 'a', { categoryId: null })).toBeNull()
    expect(moveField(fields, 'a', { categoryId: null, overFieldId: 'a' })).toBeNull()
  })

  it('shows the new order right away', () => {
    const order = { categoryId: 'graphics', fieldIds: ['x', 'a', 'y'] }
    const moved = applyFieldOrder(fields, order)

    expect(getCategoryFields(moved, 'graphics').map((field) => field.id)).toEqual(['x', 'a', 'y'])
    expect(getCategoryFields(moved, null).map((field) => field.id)).toEqual(['b', 'c'])
  })
})
