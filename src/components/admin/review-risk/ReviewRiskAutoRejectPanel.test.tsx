import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ReviewRiskAutoRejectPanel } from './ReviewRiskAutoRejectPanel'

describe('ReviewRiskAutoRejectPanel', () => {
  it('explains the matching rule and calls the auto-reject action', async () => {
    const user = userEvent.setup()
    const onAutoReject = vi.fn()

    render(
      <ReviewRiskAutoRejectPanel
        reportLabel="PC"
        eligibleCount={3}
        reviewRiskQueueCount={8}
        isCountLoading={false}
        hasCountError={false}
        isSubmitting={false}
        onAutoReject={onAutoReject}
      />,
    )

    expect(screen.getByText('Reject reports with a high risk')).toBeInTheDocument()
    expect(screen.getByText('3 of 8 PC reports with a warning match.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /reject 3 reports/i }))

    expect(onAutoReject).toHaveBeenCalledTimes(1)
  })

  it('disables the action while submitting', () => {
    render(
      <ReviewRiskAutoRejectPanel
        reportLabel="handheld"
        eligibleCount={2}
        reviewRiskQueueCount={4}
        isCountLoading={false}
        hasCountError={false}
        isSubmitting
        onAutoReject={vi.fn()}
      />,
    )

    expect(screen.getByRole('button')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByText('2 of 4 handheld reports with a warning match.')).toBeInTheDocument()
  })

  it('disables the action when no reports match the auto-reject rule', () => {
    render(
      <ReviewRiskAutoRejectPanel
        reportLabel="handheld"
        eligibleCount={0}
        reviewRiskQueueCount={5}
        isCountLoading={false}
        hasCountError={false}
        isSubmitting={false}
        onAutoReject={vi.fn()}
      />,
    )

    expect(screen.getByText('0 of 5 handheld reports with a warning match.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'No matches' })).toBeDisabled()
  })
})
