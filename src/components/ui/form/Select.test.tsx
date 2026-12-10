import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Select, type SelectChoice } from './Select'

type Status = '' | 'OPEN' | 'CLOSED'

const options: SelectChoice<Status>[] = [
  { value: '', label: 'All statuses' },
  { value: 'OPEN', label: 'Open' },
  { value: 'CLOSED', label: 'Closed' },
]

describe('Select', () => {
  it('connects each label with its own field', async () => {
    const user = userEvent.setup()
    render(
      <>
        <Select label="Status" value="" onChange={vi.fn()} options={options} />
        <Select label="Type" value="" onChange={vi.fn()} options={options} />
      </>,
    )
    await user.click(screen.getByText('Type'))
    expect(screen.getByRole('combobox', { name: 'Type' })).toHaveFocus()
  })

  it('keeps the name when the label is hidden', () => {
    render(<Select label="Status" hideLabel value="OPEN" onChange={vi.fn()} options={options} />)
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveDisplayValue('Open')
    expect(screen.queryByText('Status')).not.toBeInTheDocument()
  })

  it('returns the value of the chosen option, also when it is empty', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Select label="Status" value="OPEN" onChange={onChange} options={options} />)
    await user.selectOptions(screen.getByRole('combobox'), 'Closed')
    await user.selectOptions(screen.getByRole('combobox'), 'All statuses')
    expect(onChange.mock.calls).toEqual([['CLOSED'], ['']])
  })

  it('shows a placeholder that cannot be chosen', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(
      <Select
        label="Status"
        placeholder="Choose a status"
        value={null}
        onChange={onChange}
        options={options.slice(1)}
      />,
    )
    const field = screen.getByRole('combobox')
    expect(field).toHaveDisplayValue('Choose a status')
    expect(screen.getByText('Choose a status')).toBeDisabled()
    await user.selectOptions(field, 'Open')
    expect(onChange).toHaveBeenCalledExactlyOnceWith('OPEN')
  })
})
