import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type ComponentProps } from 'react'
import { expect, it, vi } from 'vitest'
import { pickChoice } from '@/test/choices'
import { Select, type SelectChoice } from './Select'

const options: SelectChoice[] = [
  { value: '', label: 'All statuses' },
  { value: 'OPEN', label: 'Open' },
  { value: 'OLD', label: 'Old' },
  { value: 'CLOSED', label: 'Closed' },
]

function mount(props: Partial<ComponentProps<typeof Select>> = {}) {
  const onChange = vi.fn()
  render(<Select label="Status" options={options} value="OPEN" onChange={onChange} {...props} />)
  return { onChange, user: userEvent.setup(), field: screen.getByRole('combobox') }
}

function getMarked() {
  const id = screen.getByRole('listbox').getAttribute('aria-activedescendant')
  return document.getElementById(id ?? '')?.textContent
}

it('opens from its label', async () => {
  const { user, field } = mount()
  expect(field).toHaveAccessibleName('Status')
  await user.click(screen.getByText('Status'))
  expect(screen.getByRole('listbox', { name: 'Status' })).toHaveFocus()
})

it('keeps the name when the label is hidden', () => {
  const { field } = mount({ hideLabel: true })
  expect(field).toHaveAccessibleName('Status')
  expect(field).toHaveTextContent('Open')
  expect(screen.queryByText('Status')).not.toBeInTheDocument()
})

it('returns another choice, also when its value is empty, and nothing for the same one', () => {
  const { field, onChange } = mount()
  pickChoice(field, 'Closed')
  pickChoice(field, 'All statuses')
  pickChoice(field, 'Open')
  expect(onChange.mock.calls).toEqual([['CLOSED'], ['']])
})

it('works with the keyboard and gives the focus back', async () => {
  const { user, field, onChange } = mount()
  field.focus()
  await user.keyboard('{Enter}')
  expect(getMarked()).toBe('Open')
  await user.keyboard('{End}')
  expect(getMarked()).toBe('Closed')
  await user.keyboard('{ArrowDown}{Home}{ArrowDown}{ArrowDown}')
  expect(getMarked()).toBe('Old')
  await user.keyboard('{Enter}')
  expect(onChange).toHaveBeenCalledExactlyOnceWith('OLD')
  expect(field).toHaveFocus()

  await user.keyboard('{ArrowDown}{Escape}')
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  expect(field).toHaveFocus()
})

it('finds a choice by typing, on the closed field too', async () => {
  const { user, field, onChange } = mount()
  field.focus()
  await user.keyboard('ol')
  expect(getMarked()).toBe('Old')
  await user.keyboard(' ')
  expect(onChange).not.toHaveBeenCalled()
  await user.keyboard('{Enter}')
  expect(onChange).toHaveBeenCalledExactlyOnceWith('OLD')
})

it('shows a placeholder that is not a choice', () => {
  const { field } = mount({ value: null, placeholder: 'Choose a status' })
  expect(field).toHaveTextContent('Choose a status')
  fireEvent.click(field)
  expect(screen.getAllByRole('option')).toHaveLength(options.length)
  expect(screen.queryByRole('option', { selected: true })).not.toBeInTheDocument()
})

it('does not pretend that another choice is made when the value is not in the list', () => {
  expect(mount({ value: 'ARCHIVED' }).field).toHaveTextContent('Unavailable')
})
