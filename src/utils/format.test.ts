import { expect, it } from 'vitest'
import { Role } from '@orm'
import { formatEnumLabel, formatUserRole } from './format'

it('writes a role in words', () => {
  expect(formatUserRole(Role.SUPER_ADMIN)).toBe('Super Admin')
  expect(formatUserRole()).toBe('')
})

it('writes every part of an enum value in words', () => {
  expect(formatEnumLabel('COMMENT_ON_LISTING')).toBe('Comment On Listing')
})
