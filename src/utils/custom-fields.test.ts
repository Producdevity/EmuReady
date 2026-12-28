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
  it('should return undefined for non-SELECT field types', () => {
    const textField = { type: CustomFieldType.TEXT, options: ['value1', 'value2'] }
    expect(parseCustomFieldOptions(textField)).toBeUndefined()

    const booleanField = { type: CustomFieldType.BOOLEAN, options: ['value1', 'value2'] }
    expect(parseCustomFieldOptions(booleanField)).toBeUndefined()

    const rangeField = { type: CustomFieldType.RANGE, options: ['value1', 'value2'] }
    expect(parseCustomFieldOptions(rangeField)).toBeUndefined()
  })

  it('should return undefined if options is not an array', () => {
    const field = { type: CustomFieldType.SELECT, options: null }
    expect(parseCustomFieldOptions(field)).toBeUndefined()

    const field2 = { type: CustomFieldType.SELECT, options: undefined }
    expect(parseCustomFieldOptions(field2)).toBeUndefined()

    const field3 = { type: CustomFieldType.SELECT, options: 'not-an-array' }
    expect(parseCustomFieldOptions(field3)).toBeUndefined()
  })

  it('should parse valid SELECT options correctly', () => {
    const field = {
      type: CustomFieldType.SELECT,
      options: [
        { value: 'option1', label: 'Option 1' },
        { value: 'option2', label: 'Option 2' },
      ],
    }

    const result = parseCustomFieldOptions(field)

    expect(result).toEqual([
      { value: 'option1', label: 'Option 1' },
      { value: 'option2', label: 'Option 2' },
    ])
  })

  it('should skip invalid option objects', () => {
    const field = {
      type: CustomFieldType.SELECT,
      options: [
        { value: 'option1', label: 'Option 1' },
        { invalidKey: 'should-be-skipped' },
        null,
        undefined,
        'string-should-be-skipped',
        { value: 'option2', label: 'Option 2' },
      ],
    }

    const result = parseCustomFieldOptions(field)

    expect(result).toEqual([
      { value: 'option1', label: 'Option 1' },
      { value: 'option2', label: 'Option 2' },
    ])
  })

  it('should convert values to strings', () => {
    const field = {
      type: CustomFieldType.SELECT,
      options: [
        { value: 123, label: 456 },
        { value: true, label: false },
      ],
    }

    const result = parseCustomFieldOptions(field)

    expect(result).toEqual([
      { value: '123', label: '456' },
      { value: 'true', label: 'false' },
    ])
  })

  it('should handle empty options array', () => {
    const field = { type: CustomFieldType.SELECT, options: [] }
    expect(parseCustomFieldOptions(field)).toEqual([])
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

describe('isCustomFieldValueEmpty', () => {
  it('treats nullish values as empty', () => {
    expect(isCustomFieldValueEmpty(null)).toBe(true)
    expect(isCustomFieldValueEmpty(undefined)).toBe(true)
  })

  it('considers numeric zero as a filled value', () => {
    expect(isCustomFieldValueEmpty(0)).toBe(false)
  })

  it('considers booleans as filled values', () => {
    expect(isCustomFieldValueEmpty(false)).toBe(false)
    expect(isCustomFieldValueEmpty(true)).toBe(false)
  })

  it('treats whitespace-only strings as empty', () => {
    expect(isCustomFieldValueEmpty('   ')).toBe(true)
  })

  it('treats populated arrays and objects as filled', () => {
    expect(isCustomFieldValueEmpty(['value'])).toBe(false)
    expect(isCustomFieldValueEmpty({ key: 'value' })).toBe(false)
  })
})
