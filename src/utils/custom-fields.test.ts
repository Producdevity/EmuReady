import { describe, it, expect } from 'vitest'
import { CustomFieldType } from '@orm'
import {
  getAnsweredCustomFields,
  getCustomFieldFormValues,
  getSavedCustomFieldFormValues,
  hasAnswerPerField,
  isCustomFieldValueEmpty,
  parseCustomFieldOptions,
} from './custom-fields'

describe('parseCustomFieldOptions', () => {
  it('reads the options of a select field as text and skips broken ones', () => {
    const options = [
      { value: 'a', label: 'A' },
      { other: 'x' },
      null,
      'text',
      { value: 1, label: 2 },
    ]

    expect(parseCustomFieldOptions({ type: CustomFieldType.SELECT, options })).toEqual([
      { value: 'a', label: 'A' },
      { value: '1', label: '2' },
    ])
  })

  it('has no options for another type or without a list', () => {
    const options = [{ value: 'a', label: 'A' }]

    expect(parseCustomFieldOptions({ type: CustomFieldType.TEXT, options })).toBeUndefined()
    expect(parseCustomFieldOptions({ type: CustomFieldType.SELECT, options: null })).toBeUndefined()
  })
})

const version = { id: 'version', isRequired: false, defaultValue: null }
const cache = { id: 'cache', isRequired: false, defaultValue: true }
const scale = { id: 'scale', isRequired: true, defaultValue: 100 }
function answer(customFieldDefinitionId: string, value?: unknown) {
  return {
    customFieldDefinitionId,
    value,
  }
}

describe('getCustomFieldFormValues', () => {
  it('uses the default of a new field and leaves a field without one empty', () => {
    expect(getCustomFieldFormValues([version, cache, scale], undefined)).toEqual([
      answer('version', null),
      answer('cache', true),
      answer('scale', 100),
    ])
  })

  it('keeps answers, also when the default was cleared', () => {
    expect(
      getCustomFieldFormValues(
        [version, cache, scale],
        [answer('scale', 0), answer('cache', null), answer('removed', 'old')],
      ),
    ).toEqual([answer('version', null), answer('cache', null), answer('scale', 0)])
  })

  it('uses the last answer to a field', () => {
    expect(
      getCustomFieldFormValues([cache], [answer('cache', true), answer('cache', false)]),
    ).toEqual([answer('cache', false)])
  })
})

describe('hasAnswerPerField', () => {
  it('needs one answer per field, in the same order', () => {
    const answers = [answer('version', null), answer('cache', true)]
    expect(hasAnswerPerField([version, cache], answers)).toBe(true)
    expect(hasAnswerPerField([cache, version], answers)).toBe(false)
    expect(hasAnswerPerField([version, cache, scale], answers)).toBe(false)
    expect(hasAnswerPerField([version], answers)).toBe(false)
    expect(hasAnswerPerField([version], undefined)).toBe(false)
  })
})

describe('getSavedCustomFieldFormValues', () => {
  it('uses the default only for a required field without an answer', () => {
    expect(
      getSavedCustomFieldFormValues(
        [version, cache, scale],
        [answer('version', '1.2'), answer('scale', '')],
      ),
    ).toEqual([answer('version', '1.2'), answer('cache', null), answer('scale', 100)])
  })
})

describe('getAnsweredCustomFields', () => {
  it('keeps "off" and zero but leaves out empty answers', () => {
    const answered = [answer('cache', false), answer('scale', 0)]
    expect(
      getAnsweredCustomFields([...answered, answer('a', ''), answer('b', null), answer('c')]),
    ).toEqual(answered)
    expect(getAnsweredCustomFields(null)).toEqual([])
  })
})

it.each([
  { empty: true, values: [null, undefined, Number.NaN, '', '   ', [], {}] },
  { empty: false, values: [0, false, true, 'a', ['a'], { key: 'a' }, new Date(0)] },
])('takes $values as empty: $empty', ({ empty, values }) => {
  for (const value of values) expect(isCustomFieldValueEmpty(value)).toBe(empty)
})
