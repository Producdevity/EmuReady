import { describe, expect, it } from 'vitest'
import { CustomFieldType } from '@orm'
import { assertAnswersFit, type AnswerDefinition } from './validate-custom-fields'

const renderer: AnswerDefinition = {
  id: 'renderer',
  label: 'Renderer',
  type: CustomFieldType.SELECT,
  isRequired: false,
  options: [{ value: 'vulkan', label: 'Vulkan' }],
  rangeMin: null,
  rangeMax: null,
}
const speed: AnswerDefinition = {
  ...renderer,
  id: 'speed',
  label: 'Speed',
  type: CustomFieldType.RANGE,
  options: null,
  rangeMin: 50,
  rangeMax: 200,
}
const opacity: AnswerDefinition = {
  ...speed,
  id: 'opacity',
  label: 'Opacity',
  rangeMin: null,
  rangeMax: null,
}
const definitions = [renderer, speed, opacity]

function check(answers: { customFieldDefinitionId: string; value: unknown }[]) {
  return () => assertAnswersFit(definitions, 'emulator-1', answers)
}

describe('assertAnswersFit', () => {
  it('accepts answers the report form accepts, and empty answers', () => {
    expect(
      check([
        { customFieldDefinitionId: 'renderer', value: 'vulkan' },
        { customFieldDefinitionId: 'speed', value: 200 },
        { customFieldDefinitionId: 'opacity', value: null },
      ]),
    ).not.toThrow()
  })

  it('refuses a choice that is not an option value, even its label', () => {
    expect(check([{ customFieldDefinitionId: 'renderer', value: 'Vulkan' }])).toThrow('Renderer')
  })

  it('refuses a number outside the range, and a number sent as text', () => {
    expect(check([{ customFieldDefinitionId: 'speed', value: 201 }])).toThrow('Speed')
    expect(check([{ customFieldDefinitionId: 'speed', value: '100' }])).toThrow('Speed')
  })

  it('holds a range stored without bounds to the 0 to 100 the forms offer', () => {
    expect(check([{ customFieldDefinitionId: 'opacity', value: 100 }])).not.toThrow()
    expect(check([{ customFieldDefinitionId: 'opacity', value: 101 }])).toThrow(
      "Custom field 'Opacity' must be a number from 0 to 100",
    )
  })

  it('refuses a setting of another emulator and a setting answered twice', () => {
    expect(check([{ customFieldDefinitionId: 'other', value: true }])).toThrow('other')
    expect(
      check([
        { customFieldDefinitionId: 'speed', value: 60 },
        { customFieldDefinitionId: 'speed', value: 70 },
      ]),
    ).toThrow('more than once')
  })

  it('keeps an answer equal to the saved one, but not a changed one', () => {
    const saved = [{ customFieldDefinitionId: 'renderer', value: 'OpenGL' }]
    expect(() => assertAnswersFit(definitions, 'emulator-1', saved, saved)).not.toThrow()
    expect(() =>
      assertAnswersFit(
        definitions,
        'emulator-1',
        [{ customFieldDefinitionId: 'renderer', value: 'Metal' }],
        saved,
      ),
    ).toThrow('Renderer')
  })
})
