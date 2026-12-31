import { act, renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { type CustomFieldDefinitionWithOptions } from '@/utils/custom-field-validation'
import { CustomFieldType } from '@orm'
import { type CustomFieldAnswers } from './report-create.types'
import { useConfigImport } from './useConfigImport'
import type { ChangeEvent } from 'react'

vi.mock('@/features/custom-fields/driver/client/hooks/useListedDriverValue', () => ({
  useListedDriverValue: () => async (value: string) => value,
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

function configFile(name: string, text: string | Promise<string> = ''): File {
  const file = new File([], name)
  Object.defineProperty(file, 'text', { value: async () => text })
  return file
}

function setup(emulatorName = 'Eden') {
  let answers: CustomFieldAnswers = [CACHE, ADDED].map((entry) => ({
    customFieldDefinitionId: entry.id,
    value: null,
  }))
  const { result } = renderHook(() =>
    useConfigImport({
      emulatorName,
      fields: [CACHE, ADDED],
      initialSummary: null,
      initialError: null,
      getAnswers: () => answers,
      setAnswers: (next) => {
        answers = next
      },
    }),
  )
  function upload(file: File) {
    const input = document.createElement('input')
    Object.defineProperty(input, 'files', { value: [file] })
    return act(async () => {
      void result.current.upload({ target: input } as ChangeEvent<HTMLInputElement>)
    })
  }
  return {
    result,
    upload,
    getAnswer: (id: string) => answers.find((a) => a.customFieldDefinitionId === id)?.value,
  }
}

it.each([
  ['Eden', '[Renderer]\nuse_disk_shader_cache=false', false],
  ['Azahar', '[Renderer]\nuse_disk_shader_cache=true', true],
])(
  'fills in the settings of an %s file and leaves the others',
  async (emulatorName, text, value) => {
    const { result, upload, getAnswer } = setup(emulatorName)
    await upload(configFile('Config.INI', text))
    expect(getAnswer('cache')).toBe(value)
    expect(getAnswer('added')).toBeNull()
    expect(result.current.summary).toMatchObject({ source: 'Config.INI', filled: 1 })
  },
)

it.each([
  ['Eden', 'config.json', 'Choose a .ini file of Eden.'],
  ['GameNative', 'config.ini', 'Choose a .json file of GameNative.'],
])('refuses for %s the file %s', async (emulatorName, name, message) => {
  const { result, upload } = setup(emulatorName)
  await upload(configFile(name))
  expect(result.current.error).toBe(message)
  expect(result.current.summary).toBeNull()
})

it('shows nothing of an older file that fails after a newer one was read', async () => {
  const { result, upload } = setup()
  const older = Promise.withResolvers<string>()
  await upload(configFile('older.ini', older.promise))
  await upload(configFile('newer.ini', '[Renderer]\nuse_disk_shader_cache=true'))
  expect(result.current.isImporting).toBe(true)

  await act(async () => older.reject(new Error('Not readable')))
  expect(result.current.isImporting).toBe(false)
  expect(result.current.error).toBeNull()
  expect(result.current.summary?.source).toBe('newer.ini')
})
