import { describe, expect, it } from 'vitest'
import { CreateCustomFieldTemplateSchema } from '@/features/emulators/custom-field-templates/shared/template.schemas'
import { CustomFieldType } from '@orm'

describe('template field attributes', () => {
  it('normalizes numeric range defaults saved by the previous editor', () => {
    const result = CreateCustomFieldTemplateSchema.parse({
      name: 'Graphics',
      fields: [
        {
          name: 'resolution',
          label: 'Resolution',
          type: CustomFieldType.RANGE,
          defaultValue: '1.5',
          rangeMin: 0.25,
          rangeMax: 4,
        },
      ],
    })
    expect(result.fields[0]?.defaultValue).toBe(1.5)
  })

  it.each(['invalid', '', 'Infinity'])(
    'rejects an invalid serialized range default: %s',
    (defaultValue) => {
      expect(
        CreateCustomFieldTemplateSchema.safeParse({
          name: 'Graphics',
          fields: [
            {
              name: 'resolution',
              label: 'Resolution',
              type: CustomFieldType.RANGE,
              defaultValue,
              rangeMin: 0.25,
              rangeMax: 4,
            },
          ],
        }).success,
      ).toBe(false)
    },
  )

  it('normalizes a dropdown default with the same whitespace rules as its options', () => {
    const result = CreateCustomFieldTemplateSchema.parse({
      name: 'Graphics',
      fields: [
        {
          name: 'renderer',
          label: 'Renderer',
          type: CustomFieldType.SELECT,
          options: [{ value: ' vulkan ', label: ' Vulkan ' }],
          defaultValue: ' vulkan ',
        },
      ],
    })
    expect(result.fields[0]?.options).toEqual([{ value: 'vulkan', label: 'Vulkan' }])
    expect(result.fields[0]?.defaultValue).toBe('vulkan')
  })
})
