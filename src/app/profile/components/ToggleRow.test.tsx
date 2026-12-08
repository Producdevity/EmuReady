import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import ToggleRow from './ToggleRow'

describe('ToggleRow', () => {
  it('names the switch by the visible label and description without repeating the label', () => {
    const onChange = vi.fn()
    render(
      <ToggleRow
        label="Show Mature Content"
        description="Include erotic 18+ games in results"
        checked={false}
        onChange={onChange}
      />,
    )
    const toggle = screen.getByRole('switch', { name: 'Show Mature Content' })
    expect(toggle).toHaveAccessibleDescription('Include erotic 18+ games in results')
    expect(screen.getAllByText('Show Mature Content')).toHaveLength(1)
    fireEvent.click(toggle)
    expect(onChange).toHaveBeenCalledExactlyOnceWith(true)
  })
})
