import { render, screen } from '@testing-library/react'
import { type FieldErrors } from 'react-hook-form'
import { expect, it } from 'vitest'
import { FormValidationSummary } from './FormValidationSummary'

const required = { type: 'required', message: 'Required' }

interface Case {
  problem: string
  errors: FieldErrors<{
    gameId: string
    someFieldKey: string
    customFieldValues: { value: string }[]
  }>
  message: string
}

it.each<Case>([
  { problem: 'a known field', errors: { gameId: required }, message: 'Game is required' },
  {
    problem: 'a field without a label',
    errors: { someFieldKey: required },
    message: 'Some Field Key is required',
  },
  {
    problem: 'an emulator setting',
    errors: { customFieldValues: [{ value: required }] },
    message: 'Texture Filter is required',
  },
  {
    problem: 'an emulator setting, not also the whole list',
    errors: { customFieldValues: { ...required, 0: { value: required } } },
    message: 'Texture Filter is required',
  },
  {
    problem: 'the list of emulator settings',
    errors: { customFieldValues: required },
    message: 'Custom fields are required',
  },
])('names $problem', ({ errors, message }) => {
  render(
    <FormValidationSummary
      errors={errors}
      fieldLabels={{ gameId: 'Game' }}
      customFieldDefinitions={[{ id: 'cf-1', label: 'Texture Filter', name: 'texture_filter' }]}
    />,
  )

  expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([message])
})
