import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { PAGE_SIZE_OPTIONS } from '@/data/constants'
import { PageSizeSelector } from './PageSizeSelector'

describe('PageSizeSelector', () => {
  it('shows the current size and offers every size', () => {
    render(<PageSizeSelector value={25} onChange={vi.fn()} />)

    expect(screen.getByRole('combobox', { name: 'Items per page' })).toHaveValue('25')
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(
      PAGE_SIZE_OPTIONS.map(String),
    )
  })

  it('reports the chosen size as a number', async () => {
    const onChange = vi.fn()
    render(<PageSizeSelector value={10} onChange={onChange} />)

    await userEvent.selectOptions(screen.getByRole('combobox'), '50')

    expect(onChange).toHaveBeenCalledExactlyOnceWith(50)
  })

  it('can be disabled', () => {
    render(<PageSizeSelector value={10} onChange={vi.fn()} disabled />)

    expect(screen.getByRole('combobox')).toBeDisabled()
  })
})
