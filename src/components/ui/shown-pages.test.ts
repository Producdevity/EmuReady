import { expect, it } from 'vitest'
import { getShownPages } from './shown-pages'

it.each([
  { page: 1, pages: 789, shown: [1, 2, 3, 789] },
  { page: 2, pages: 789, shown: [1, 2, 3, 789] },
  { page: 40, pages: 789, shown: [1, 39, 40, 41, 789] },
  { page: 789, pages: 789, shown: [1, 787, 788, 789] },
  { page: 2, pages: 2, shown: [1, 2] },
  { page: 3, pages: 4, shown: [1, 2, 3, 4] },
])('shows $shown on page $page of $pages', ({ page, pages, shown }) => {
  expect(getShownPages(page, pages)).toEqual(shown)
})
