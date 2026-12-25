import { act, renderHook } from '@testing-library/react'
import { expect, it } from 'vitest'
import { useSelection } from './useSelection'

it('forgets the selected rows when the list shows other rows', () => {
  const { result, rerender } = renderHook(({ view }) => useSelection(view), {
    initialProps: { view: 'page 1' },
  })
  act(() => result.current.toggle('a', true))
  act(() => result.current.toggle('b', true))
  act(() => result.current.toggle('a', false))
  expect(result.current.ids).toEqual(['b'])

  rerender({ view: 'page 2' })
  expect(result.current.ids).toEqual([])
  act(() => result.current.set(['c']))
  expect(result.current.ids).toEqual(['c'])
})
