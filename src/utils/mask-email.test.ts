import { expect, it } from 'vitest'
import { maskEmail } from './mask-email'

it.each([
  ['juniper@example.com', 'ju••••@example.com'],
  ['j@example.com', 'j••••@example.com'],
])('masks %s', (email, masked) => {
  expect(maskEmail(email)).toBe(masked)
})
