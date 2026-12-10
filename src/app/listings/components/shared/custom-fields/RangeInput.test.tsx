import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { RangeInput } from './RangeInput'

function Resolution(props: { decimals?: number }) {
  const [value, setValue] = useState(100)
  return (
    <>
      <label htmlFor="resolution">Resolution</label>
      <RangeInput
        id="resolution"
        label="Resolution"
        value={value}
        onChange={setValue}
        min={50}
        max={400}
        decimals={props.decimals ?? 0}
        unit="%"
      />
      <output>{value}</output>
    </>
  )
}

const getNumberField = () => screen.getByRole('spinbutton', { name: 'Resolution' })

describe('RangeInput', () => {
  it('accepts a number whose first digits are below the minimum', async () => {
    render(<Resolution />)

    await userEvent.clear(getNumberField())
    await userEvent.type(getNumberField(), '150')

    expect(getNumberField()).toHaveValue(150)
    expect(screen.getByRole('status')).toHaveTextContent('150')
  })

  it.each([
    ['9', '50'],
    ['900', '400'],
  ])('moves %s to the nearest limit when the field is left', async (typed, expected) => {
    render(<Resolution />)

    await userEvent.clear(getNumberField())
    await userEvent.type(getNumberField(), typed)
    await userEvent.tab()

    expect(getNumberField()).toHaveValue(Number(expected))
    expect(screen.getByRole('status')).toHaveTextContent(expected)
  })

  it('keeps the previous value when the field is left empty', async () => {
    render(<Resolution />)

    await userEvent.clear(getNumberField())
    await userEvent.tab()

    expect(getNumberField()).toHaveValue(100)
  })

  it('rounds to the number of decimals', async () => {
    render(<Resolution decimals={1} />)

    await userEvent.clear(getNumberField())
    await userEvent.type(getNumberField(), '75.26')
    await userEvent.tab()

    expect(getNumberField()).toHaveValue(75.3)
  })
})
