import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { ReviewRiskWarningBanner } from './ReviewRiskWarningBanner'

it('shows nothing when there are no review risk signals', () => {
  const { container } = render(
    <ReviewRiskWarningBanner authorRiskProfile={null} submissionRiskProfile={null} />,
  )

  expect(container).toBeEmptyDOMElement()
})
