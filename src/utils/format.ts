import { pipe, map, split, capitalize, toLowerCase, join } from 'remeda'
import { type Role } from '@orm'

export function formatUserRole(role?: Role) {
  if (!role) return ''
  return pipe(
    role,
    (r: string) => r.replace('_', ' '),
    toLowerCase,
    split(' '),
    map((word) => capitalize(word)),
    join(' '),
  )
}

export function formatEnumLabel(val: string) {
  return val
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (l) => l.toUpperCase())
}
