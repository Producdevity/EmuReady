import { expect, it } from 'vitest'
import { hasEnoughReportsToRank, rankByResults } from './rank-results'

function entry(name: string, good: number, bad: number) {
  return { name, ratings: [good, 0, 0, 0, bad, 0, 0, 0] }
}

function order(entries: ReturnType<typeof entry>[]) {
  return rankByResults(entries).map(({ name }) => name)
}

it('prefers a good share that many reports confirm', () => {
  expect(order([entry('four of four', 4, 0), entry('90 of 100', 90, 10)])).toEqual([
    '90 of 100',
    'four of four',
  ])
})

it('puts fewer than three reports last, however good they are', () => {
  expect(order([entry('two of two', 2, 0), entry('one of ten', 1, 9)])).toEqual([
    'one of ten',
    'two of two',
  ])
})

it('puts more reports first when nothing is good', () => {
  expect(order([entry('three', 0, 3), entry('nine', 0, 9)])).toEqual(['nine', 'three'])
})

it('needs three reports to name the best', () => {
  expect(hasEnoughReportsToRank(entry('two', 2, 0))).toBe(false)
  expect(hasEnoughReportsToRank(entry('three', 0, 3))).toBe(true)
})
