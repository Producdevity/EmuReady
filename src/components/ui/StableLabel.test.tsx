import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { StableLabel } from './StableLabel'

it('keeps room for every text but only names the current one', () => {
  render(
    <button type="button">
      <StableLabel label="Follow" labels={['Follow', 'Following']} />
    </button>,
  )

  const button = screen.getByRole('button', { name: 'Follow' })
  expect(button).toHaveTextContent(/^Follow$/)
  expect(button.querySelector('[data-label="Following"]')).toHaveClass('invisible')
})
