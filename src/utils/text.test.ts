import { describe, it, expect } from 'vitest'
import {
  formatCountLabel,
  joinNames,
  normalizeString,
  normalizeWhitespace,
  bytesToHuman,
} from './text'

describe('formatCountLabel', () => {
  it('should format count label correctly', () => {
    expect(formatCountLabel('field', 0)).toBe('0 fields')
    expect(formatCountLabel('Pokémon', 69)).toBe('69 Pokémons')
    expect(formatCountLabel('Report', 1)).toBe('1 Report')
    expect(formatCountLabel('report', 19571)).toBe('19,571 reports')
  })
})

it.each([
  { title: 'Astérix & Obélix XXL 2', plain: 'asterix & obelix xxl 2' },
  { title: 'POKÉMON™: Müller, Señor, São', plain: 'pokemon™: muller, senor, sao' },
  { title: 'Super Mario Bros.', plain: 'super mario bros.' },
])('writes $title without accents and capitals', ({ title, plain }) => {
  expect(normalizeString(title)).toBe(plain)
})

describe('normalizeWhitespace', () => {
  it('should trim and collapse whitespace while preserving casing and accents', () => {
    expect(normalizeWhitespace('  GeForce   RTX 4090  ')).toBe('GeForce RTX 4090')
    expect(normalizeWhitespace('  Ryzen\t7\n7800X3D  ')).toBe('Ryzen 7 7800X3D')
    expect(normalizeWhitespace('  Café   Pro  ')).toBe('Café Pro')
  })
})

describe('bytesToHuman', () => {
  it('should return null for undefined or non-positive values', () => {
    expect(bytesToHuman()).toBeNull()
    expect(bytesToHuman(0)).toBeNull()
    expect(bytesToHuman(-100)).toBeNull()
  })

  it('picks the unit and stays at GB', () => {
    expect(bytesToHuman(500)).toBe('500.0 B')
    expect(bytesToHuman(1024)).toBe('1.0 KB')
    expect(bytesToHuman(1572864)).toBe('1.5 MB')
    expect(bytesToHuman(2 * 1024 ** 4)).toBe('2048.0 GB')
  })
})

it.each([
  { names: ['A'], text: 'A' },
  { names: ['A', 'B'], text: 'A or B' },
  { names: ['A', 'B', 'C', 'D'], text: 'A, B or 2 more' },
])('joins $names', ({ names, text }) => {
  expect(joinNames(names)).toBe(text)
})
