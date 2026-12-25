import { render, screen } from '@testing-library/react'
import { ImageIcon, Save, Type } from 'lucide-react'
import { describe, expect, it, vi } from 'vitest'
import { translatePage } from '@/test/translate-page'
import { Button } from './Button'
import { PickerStatus } from './form/combobox/PickerStatus'
import { type OptionResults, type SelectOption } from './form/combobox/types'
import { Pagination } from './Pagination'

function optionResults(changes: Partial<OptionResults<SelectOption>>): OptionResults<SelectOption> {
  return {
    options: [],
    hasMore: false,
    loadMore: vi.fn(),
    isCurrent: () => true,
    isLoading: false,
    hasError: false,
    retry: vi.fn(),
    ...changes,
  }
}

describe('on a page the browser has translated', () => {
  it('shows the next message of a picker', () => {
    const { rerender } = render(
      <PickerStatus results={optionResults({ requiredSearchLength: 2 })} isEmpty />,
    )
    translatePage()
    rerender(<PickerStatus results={optionResults({ isLoading: true })} isEmpty />)
    expect(screen.getByRole('status')).toHaveTextContent(/^Loading\.\.\.$/)
    translatePage()
    rerender(<PickerStatus results={optionResults({})} isEmpty />)
    expect(screen.getByRole('status')).toHaveTextContent(/^No results found\.$/)
  })

  it.each([{ icon: undefined }, { icon: Save }])(
    'switches a button to loading and back',
    (props) => {
      const { rerender } = render(<Button icon={props.icon}>Save</Button>)
      translatePage()
      rerender(
        <Button icon={props.icon} isLoading>
          Save
        </Button>,
      )
      expect(screen.getByRole('button')).toHaveTextContent(/^Loading\.\.\.$/)
      translatePage()
      rerender(<Button icon={props.icon}>Save</Button>)
      expect(screen.getByRole('button')).toHaveTextContent(/^Save$/)
    },
  )

  it('changes the text of a button', () => {
    const { rerender } = render(<Button>Follow</Button>)
    translatePage()
    rerender(<Button>Unfollow</Button>)
    expect(screen.getByRole('button')).toHaveTextContent(/^Unfollow$/)
  })
  it('swaps the icon of a button', () => {
    const { rerender } = render(<Button icon={ImageIcon}>Show logos</Button>)
    translatePage()
    rerender(<Button icon={Type}>Show names</Button>)
    expect(screen.getByRole('button')).toHaveTextContent(/^Show names$/)
  })

  it('shows the part of the list after a page change', () => {
    const { rerender } = render(
      <Pagination
        page={2}
        totalPages={3}
        totalItems={50}
        itemsPerPage={20}
        onPageChange={vi.fn()}
      />,
    )
    translatePage()
    rerender(
      <Pagination
        page={3}
        totalPages={3}
        totalItems={50}
        itemsPerPage={20}
        onPageChange={vi.fn()}
      />,
    )
    expect(screen.getByRole('navigation')).toHaveTextContent('41 to 50 of 50')
  })
})
