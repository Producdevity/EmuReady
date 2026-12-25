import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useForm, useWatch } from 'react-hook-form'
import { describe, expect, it } from 'vitest'
import { RatingField } from './RatingField'

const scales = [
  { id: 11, label: 'Perfect', rank: 1, description: 'No issues' },
  { id: 12, label: 'Playable', rank: 3, description: 'Small issues' },
  { id: 13, label: 'Nothing', rank: 8, description: 'Does not start' },
]

function Form(props: { performanceId?: number }) {
  const form = useForm<{ performanceId: number | undefined }>({
    defaultValues: { performanceId: props.performanceId },
  })
  const value = useWatch({ control: form.control, name: 'performanceId' })
  return (
    <>
      <RatingField control={form.control} name="performanceId" scales={scales} />
      <output>{JSON.stringify(value ?? null)}</output>
    </>
  )
}

function getSlider() {
  return screen.getByRole('slider', { name: 'Rating' })
}

describe('RatingField', () => {
  it('goes from the worst rating to the best and explains the chosen one', () => {
    render(<Form performanceId={12} />)
    expect(getSlider()).toHaveAttribute('aria-valuetext', 'Playable')
    expect(screen.getByText('Small issues')).toBeInTheDocument()

    fireEvent.change(getSlider(), { target: { value: '2' } })
    expect(screen.getByRole('status')).toHaveTextContent('11')
    expect(screen.getByText('No issues')).toBeInTheDocument()

    fireEvent.change(getSlider(), { target: { value: '0' } })
    expect(screen.getByRole('status')).toHaveTextContent('13')
  })

  it('starts without a rating and takes the worst one on a click where the knob rests', async () => {
    render(<Form />)
    expect(getSlider()).toHaveAttribute('aria-valuetext', 'Not chosen')
    expect(screen.getByRole('status')).toHaveTextContent('null')

    await userEvent.click(getSlider())
    expect(getSlider()).toHaveAttribute('aria-valuetext', 'Nothing')
    expect(screen.getByRole('status')).toHaveTextContent('13')
  })
})
