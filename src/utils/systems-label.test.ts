import { expect, it } from 'vitest'
import { getSystemsLabel } from './systems-label'

it.each([
  [[], 'No systems listed'],
  [['Nintendo Switch'], 'Nintendo Switch'],
  [['GameCube', 'Wii'], 'GameCube and Wii'],
  [['PSP', 'PS1', 'NES'], 'PSP and 2 more'],
])('%j is %s', (systems, label) => {
  expect(getSystemsLabel(systems)).toBe(label)
})
