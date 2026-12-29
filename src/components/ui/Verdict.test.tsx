import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { Verdict } from './Verdict'

it('names the rating before what it is about', () => {
  render(
    <Verdict label="Perfect" rank={1}>
      on Retroid Pocket 5, from 12 reports
    </Verdict>,
  )
  expect(screen.getByText('Perfect').parentElement).toHaveTextContent(
    'Perfecton Retroid Pocket 5, from 12 reports',
  )
})
