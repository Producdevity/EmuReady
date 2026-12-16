import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useForm, useWatch } from 'react-hook-form'
import { describe, expect, it } from 'vitest'
import { PerformanceSelector } from './PerformanceSelector'

const scales = [
  { id: 1, label: 'Perfect', rank: 1, description: 'No issues' },
  { id: 2, label: 'Playable', rank: 3, description: 'Small issues' },
]

function Form(props: { performanceId?: number }) {
  const form = useForm<{ performanceId: number | undefined }>({
    defaultValues: { performanceId: props.performanceId },
  })
  const value = useWatch({ control: form.control, name: 'performanceId' })
  return (
    <>
      <PerformanceSelector
        control={form.control}
        name="performanceId"
        performanceScalesData={scales}
      />
      <output>{JSON.stringify(value ?? null)}</output>
    </>
  )
}

function getField() {
  return screen.getByRole('combobox', { name: 'Performance' })
}

describe('PerformanceSelector', () => {
  it('changes a saved rating more than once', async () => {
    const user = userEvent.setup()
    render(<Form performanceId={1} />)
    expect(getField()).toHaveDisplayValue('Perfect')
    expect(screen.getByText('No issues')).toBeInTheDocument()

    await user.selectOptions(getField(), 'Playable')
    expect(screen.getByRole('status')).toHaveTextContent('2')
    expect(screen.getByText('Small issues')).toBeInTheDocument()

    await user.selectOptions(getField(), 'Perfect')
    expect(screen.getByRole('status')).toHaveTextContent('1')
  })

  it('keeps the rating when the empty option is chosen', async () => {
    const user = userEvent.setup()
    render(<Form performanceId={1} />)
    await user.selectOptions(getField(), '')
    expect(getField()).toHaveDisplayValue('Perfect')
    expect(screen.getByRole('status')).toHaveTextContent('1')
  })
})
