import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { RISK_SIGNAL_TYPES } from '@/schemas/authorRisk'
import { RiskNotice } from './RiskNotice'

it('lists what to check before an approval', () => {
  render(
    <RiskNotice
      report={{
        authorRiskProfile: {
          authorId: 'author',
          signals: [
            {
              type: RISK_SIGNAL_TYPES.NEW_AUTHOR,
              severity: 'low',
              label: 'New author',
              description: 'First report on the site',
            },
          ],
          highestSeverity: 'low',
        },
        submissionRiskProfile: null,
      }}
    />,
  )

  expect(screen.getByText('Check before you approve')).toBeInTheDocument()
  expect(screen.getByRole('listitem')).toHaveTextContent('New author. First report on the site')
})

it('shows nothing without a warning', () => {
  const { container } = render(
    <RiskNotice report={{ authorRiskProfile: null, submissionRiskProfile: null }} />,
  )
  expect(container).toBeEmptyDOMElement()
})
