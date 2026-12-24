import { act, fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { type CustomFieldDefinitionWithOptions } from '@/utils/custom-field-validation'
import { CustomFieldType } from '@orm'
import { type CustomFieldAnswers } from './report-create.types'
import { useConfigImport } from './useConfigImport'

vi.mock('@/features/custom-fields/driver/client/hooks/useListedDriverValue', () => ({
  useListedDriverValue: () => async (value: string) => value,
}))
vi.mock('@/lib/toast', () => ({
  default: { success: vi.fn(), info: vi.fn(), warning: vi.fn(), error: vi.fn() },
}))

function field(id: string, name: string): CustomFieldDefinitionWithOptions {
  return {
    id,
    emulatorId: 'eden',
    categoryId: null,
    categoryOrder: 0,
    displayOrder: 0,
    placeholder: null,
    name,
    label: name,
    type: CustomFieldType.BOOLEAN,
    isRequired: false,
    options: null,
    defaultValue: null,
    rangeMin: null,
    rangeMax: null,
    rangeDecimals: null,
    rangeUnit: null,
  }
}

const CACHE = field('cache', 'disk_shader_cache')
const ADDED = field('added', 'something_new')

const setAnswers = vi.fn<(answers: CustomFieldAnswers) => void>()

function Upload(props: { fields: CustomFieldDefinitionWithOptions[] }) {
  const { upload } = useConfigImport({
    emulatorName: 'Eden',
    fields: props.fields,
    getAnswers: () => [],
    setAnswers,
  })
  return <input type="file" aria-label="Config" onChange={(event) => void upload(event)} />
}

it('fills in the fields the form has when the file has been read', async () => {
  const reading = Promise.withResolvers<string>()
  const file = new File([], 'config.ini')
  Object.defineProperty(file, 'text', { value: () => reading.promise })
  const { rerender } = render(<Upload fields={[CACHE]} />)

  fireEvent.change(screen.getByLabelText('Config'), { target: { files: [file] } })
  rerender(<Upload fields={[ADDED, CACHE]} />)
  await act(async () => reading.resolve('[Renderer]\nuse_disk_shader_cache=true'))

  const answers = setAnswers.mock.calls[0]?.[0]
  expect(answers?.map((answer) => answer.customFieldDefinitionId)).toEqual(['added', 'cache'])
  expect(answers?.[1].value).toBe(true)
})
