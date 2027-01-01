import { expect, it } from 'vitest'
import getSafePlaceholderImageUrl from './getSafePlaceholderImageUrl'

it.each([
  { title: '  Game Title  ', text: 'Game Title' },
  { title: null, text: '' },
  { title: 'Game\u0000\u0001é Title', text: 'Game Title' },
  { title: 'A[b](c)%d/e+<f>&g', text: 'Abcdef&g' },
  { title: 'This is a very long game title', text: 'This is a very' },
])('shows $text on the placeholder of $title', ({ title, text }) => {
  const url = new URL(getSafePlaceholderImageUrl(title))

  expect(url.origin + url.pathname).toBe('https://placehold.co/400x300/9ca3af/1e293b/webp')
  expect([...url.searchParams]).toEqual([['text', text]])
})
