import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PAGE_SIZE_OPTIONS } from '@/data/constants'
import { pickChoice } from '@/test/choices'
import { PageSizeSelector } from './PageSizeSelector'

describe('PageSizeSelector', () => {
  it('shows the current size and offers every size', () => {
    render(<PageSizeSelector value={25} onChange={vi.fn()} />)

    const field = screen.getByRole('combobox', { name: 'Items per page' })
    expect(field).toHaveTextContent('25')
    fireEvent.click(field)
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(
      PAGE_SIZE_OPTIONS.map(String),
    )
  })

  it('reports the chosen size as a number', () => {
    const onChange = vi.fn()
    render(<PageSizeSelector value={10} onChange={onChange} />)

    pickChoice(screen.getByRole('combobox'), '50')

    expect(onChange).toHaveBeenCalledExactlyOnceWith(50)
  })
})
