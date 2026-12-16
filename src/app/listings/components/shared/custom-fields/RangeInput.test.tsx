import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { RangeInput } from './RangeInput'

function Resolution(props: { decimals?: number; isRequired?: boolean; initial?: number | null }) {
  const [value, setValue] = useState(props.initial === undefined ? 100 : props.initial)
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
        aria-required={props.isRequired}
      />
      <output>{value}</output>
    </>
  )
}

function getNumberField() {
  return screen.getByRole('spinbutton', { name: 'Resolution' })
}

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

  it('shows no number until one is set', async () => {
    render(<Resolution initial={null} />)

    expect(getNumberField()).toHaveValue(null)
    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuetext', 'Not set')

    fireEvent.change(screen.getByRole('slider'), { target: { value: '60' } })

    expect(getNumberField()).toHaveValue(60)
    expect(screen.getByRole('slider')).not.toHaveAttribute('aria-valuetext')
  })

  it('sets the minimum when the unset slider is clicked there', async () => {
    render(<Resolution initial={null} />)

    await userEvent.click(screen.getByRole('slider'))

    expect(getNumberField()).toHaveValue(50)
  })

  it.each([
    ['{ArrowDown}', 50],
    ['{ArrowLeft}', 50],
    ['{Shift}', null],
  ])('answers %s on the unset slider with %s', async (key, expected) => {
    render(<Resolution initial={null} />)

    await userEvent.tab()
    expect(screen.getByRole('slider')).toHaveFocus()
    await userEvent.keyboard(key)

    expect(getNumberField()).toHaveValue(expected)
  })

  it('does not set a number when an empty field is only visited', async () => {
    render(<Resolution initial={null} />)

    await userEvent.click(getNumberField())
    await userEvent.tab()

    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('removes the number when an optional field is left empty', async () => {
    render(<Resolution />)

    await userEvent.clear(getNumberField())
    await userEvent.tab()

    expect(getNumberField()).toHaveValue(null)
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('keeps the previous number when a required field is left empty', async () => {
    render(<Resolution isRequired />)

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

  it.each([
    { min: 0, max: 0.9, typed: '0.8', expected: 0 },
    { min: 0.4, max: 2, typed: '0.4', expected: 0.4 },
    { min: 0.5, max: 4.5, typed: '1.5', expected: 1.5 },
    { min: 0.5, max: 4.5, typed: '4.4', expected: 4.5 },
  ])(
    'moves $typed between $min and $max to the slider position $expected',
    async ({ min, max, typed, expected }) => {
      const onChange = vi.fn()
      render(
        <RangeInput
          label="Scale"
          aria-label="Scale"
          value={min}
          onChange={onChange}
          min={min}
          max={max}
          decimals={0}
          unit="x"
        />,
      )
      const field = screen.getByRole('spinbutton')

      await userEvent.clear(field)
      await userEvent.type(field, typed)
      await userEvent.tab()

      expect(onChange).toHaveBeenLastCalledWith(expected)
    },
  )

  it('keeps every typed hundredth as it is', async () => {
    const onChange = vi.fn()
    render(
      <RangeInput
        label="Scale"
        value={0}
        onChange={onChange}
        min={0}
        max={1.15}
        decimals={2}
        unit="x"
      />,
    )
    const field = screen.getByRole('spinbutton')

    for (const typed of [0.07, 0.29, 0.57, 1.1, 1.15]) {
      fireEvent.change(field, { target: { value: String(typed) } })
      expect(onChange).toHaveBeenLastCalledWith(typed)
    }
  })
})
