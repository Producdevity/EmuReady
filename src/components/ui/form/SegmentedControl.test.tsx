import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { SegmentedControl } from './SegmentedControl'

const options = [
  { value: 'off', label: 'Off' },
  { value: 'on', label: 'On' },
]

function Cache(props: { initial: string | null }) {
  const [value, setValue] = useState(props.initial)
  return <SegmentedControl label="Cache" options={options} value={value} onChange={setValue} />
}

describe('SegmentedControl', () => {
  it('is a named group with one chosen option', async () => {
    render(<Cache initial="off" />)

    expect(screen.getByRole('radiogroup', { name: 'Cache' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Off' })).toBeChecked()

    await userEvent.click(screen.getByText('On'))

    expect(screen.getByRole('radio', { name: 'On' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Off' })).not.toBeChecked()
  })

  it('changes the choice with the arrow keys', async () => {
    render(<Cache initial="off" />)

    await userEvent.tab()
    expect(screen.getByRole('radio', { name: 'Off' })).toHaveFocus()
    await userEvent.keyboard('{ArrowRight}')

    expect(screen.getByRole('radio', { name: 'On' })).toBeChecked()
  })

  it('shows no choice until one is made', () => {
    render(<Cache initial={null} />)

    expect(screen.queryByRole('radio', { checked: true })).not.toBeInTheDocument()
  })
})
