import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { ReportFacts } from './ReportFacts'

const newestAt = new Date(2024, 0, 11)

it.each([
  { count: 89, total: 1192, text: '89 of 1,192 reports, newest Jan 2024' },
  { count: 5, total: 5, text: '5 reports, newest Jan 2024' },
  { count: 1, total: 1, text: '1 report, Jan 2024' },
])('says "$text"', ({ count, total, text }) => {
  const { container } = render(<ReportFacts count={count} total={total} newestAt={newestAt} />)
  expect(container).toHaveTextContent(text)
})
