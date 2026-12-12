import { describe, expect, it } from 'vitest'
import { CustomFieldType } from '@orm'
import {
  findIncompatibleChange,
  type CustomFieldAttributes,
} from './custom-field-attributes.schemas'

function range(rangeMin: number | null, rangeMax: number | null): CustomFieldAttributes {
  return {
    type: CustomFieldType.RANGE,
    isRequired: false,
    options: [],
    defaultValue: null,
    placeholder: null,
    rangeMin,
    rangeMax,
    rangeUnit: null,
    rangeDecimals: null,
  }
}

describe('findIncompatibleChange for a range stored without bounds', () => {
  it('reads the missing bounds as the 0 to 100 the report form offered', () => {
    expect(findIncompatibleChange(range(null, null), range(0, 50))).toBe('narrow the range of')
    expect(findIncompatibleChange(range(null, null), range(0, 100))).toBeNull()
  })
})
