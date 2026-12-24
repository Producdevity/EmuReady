import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { Pagination } from './Pagination'

describe('Pagination', () => {
  const mockOnPageChange = vi.fn()

  beforeEach(() => {
    mockOnPageChange.mockClear()
  })

  it('should not render when totalPages is 1 or less and no pageSizeSelector', () => {
    const { container } = render(
      <Pagination page={1} totalPages={1} onPageChange={mockOnPageChange} />,
    )

    expect(container.firstChild).toBeNull()
  })

  it('should render pageSizeSelector even when totalPages is 1', () => {
    render(
      <Pagination
        page={1}
        totalPages={1}
        onPageChange={mockOnPageChange}
        pageSizeSelector={<div data-testid="page-size-selector">10 per page</div>}
      />,
    )

    expect(screen.getByTestId('page-size-selector')).toBeInTheDocument()
  })

  it('should disable previous button on first page', () => {
    render(<Pagination page={1} totalPages={5} onPageChange={mockOnPageChange} />)

    expect(screen.getByLabelText('Go to previous page')).toBeDisabled()
  })

  it('should disable next button on last page', () => {
    render(<Pagination page={5} totalPages={5} onPageChange={mockOnPageChange} />)

    expect(screen.getByLabelText('Go to next page')).toBeDisabled()
  })

  it('should call onPageChange when clicking page numbers', () => {
    render(<Pagination page={2} totalPages={5} onPageChange={mockOnPageChange} />)

    fireEvent.click(screen.getByLabelText('Go to page 3'))
    expect(mockOnPageChange).toHaveBeenCalledWith(3)
  })

  it('should call onPageChange when clicking previous/next buttons', () => {
    render(<Pagination page={3} totalPages={5} onPageChange={mockOnPageChange} />)

    fireEvent.click(screen.getByLabelText('Go to previous page'))
    expect(mockOnPageChange).toHaveBeenCalledWith(2)

    fireEvent.click(screen.getByLabelText('Go to next page'))
    expect(mockOnPageChange).toHaveBeenCalledWith(4)
  })

  it('should mark the current page', () => {
    render(<Pagination page={3} totalPages={5} onPageChange={mockOnPageChange} />)

    expect(screen.getByLabelText('Go to page 3')).toHaveAttribute('aria-current', 'page')
  })

  it('should show ellipsis and first/last pages for large pagination', () => {
    render(<Pagination page={10} totalPages={20} onPageChange={mockOnPageChange} />)

    expect(screen.getByLabelText('Go to first page')).toBeInTheDocument()
    expect(screen.getByLabelText('Go to last page')).toBeInTheDocument()
  })

  it('should hide label when showLabel is false', () => {
    render(
      <Pagination
        page={2}
        totalPages={5}
        totalItems={50}
        onPageChange={mockOnPageChange}
        showLabel={false}
      />,
    )

    expect(screen.queryByText(/results/)).not.toBeInTheDocument()
  })

  it('should show pages around current page correctly', () => {
    render(<Pagination page={10} totalPages={20} onPageChange={mockOnPageChange} />)

    expect(screen.getByLabelText('Go to page 8')).toBeInTheDocument()
    expect(screen.getByLabelText('Go to page 9')).toBeInTheDocument()
    expect(screen.getByLabelText('Go to page 10')).toBeInTheDocument()
    expect(screen.getByLabelText('Go to page 11')).toBeInTheDocument()
    expect(screen.getByLabelText('Go to page 12')).toBeInTheDocument()
  })

  it('should handle edge case when current page is near beginning', () => {
    render(<Pagination page={2} totalPages={10} onPageChange={mockOnPageChange} />)

    expect(screen.queryByLabelText('Go to first page')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Go to page 1')).toBeInTheDocument()
    expect(screen.getByLabelText('Go to page 2')).toBeInTheDocument()
    expect(screen.getByLabelText('Go to page 3')).toBeInTheDocument()
    expect(screen.getByLabelText('Go to page 4')).toBeInTheDocument()
  })

  it('should handle edge case when current page is near end', () => {
    render(<Pagination page={9} totalPages={10} onPageChange={mockOnPageChange} />)

    expect(screen.queryByLabelText('Go to last page')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Go to page 7')).toBeInTheDocument()
    expect(screen.getByLabelText('Go to page 8')).toBeInTheDocument()
    expect(screen.getByLabelText('Go to page 9')).toBeInTheDocument()
    expect(screen.getByLabelText('Go to page 10')).toBeInTheDocument()
  })

  describe('unified pagination bar with pageSizeSelector', () => {
    it('should render pageSizeSelector alongside navigation', () => {
      render(
        <Pagination
          page={2}
          totalPages={5}
          totalItems={50}
          itemsPerPage={10}
          onPageChange={mockOnPageChange}
          pageSizeSelector={<div data-testid="page-size-selector">10 per page</div>}
        />,
      )

      expect(screen.getByTestId('page-size-selector')).toBeInTheDocument()
      expect(screen.getByLabelText('Go to previous page')).toBeInTheDocument()
      expect(screen.getByLabelText('Go to next page')).toBeInTheDocument()
    })

    it('should show items count info in unified bar', () => {
      render(
        <Pagination
          page={2}
          totalPages={5}
          totalItems={50}
          itemsPerPage={10}
          onPageChange={mockOnPageChange}
          pageSizeSelector={<div data-testid="page-size-selector">10 per page</div>}
        />,
      )

      expect(screen.getByText('11 to 20 of 50 results')).toBeInTheDocument()
    })
  })
})
