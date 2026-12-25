import { expect, it } from 'vitest'
import { joinNames, memoryText } from './filter-text'

it.each([
  { names: ['A'], text: 'A' },
  { names: ['A', 'B'], text: 'A or B' },
  { names: ['A', 'B', 'C', 'D'], text: 'A, B or 2 more' },
])('joins $names', ({ names, text }) => {
  expect(joinNames(names)).toBe(text)
})

it.each([
  { minMemory: null, maxMemory: null, text: null },
  { minMemory: 16, maxMemory: null, text: '16 GB or more' },
  { minMemory: null, maxMemory: 16, text: 'up to 16 GB' },
  { minMemory: 16, maxMemory: 16, text: '16 GB' },
  { minMemory: 16, maxMemory: 32, text: '16 to 32 GB' },
])('describes $minMemory to $maxMemory as $text', ({ text, ...memory }) => {
  expect(memoryText(memory)).toBe(text)
})
