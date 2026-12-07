import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { HardwareRequestLink } from './HardwareRequestLink'

it.each([
  ['CPU', 'cpu_request.yml'],
  ['GPU', 'gpu_request.yml'],
] as const)('opens the %s request form in a new tab', (hardwareType, template) => {
  render(<HardwareRequestLink hardwareType={hardwareType} />)
  const link = screen.getByRole('link', { name: `Request a ${hardwareType} on GitHub` })
  const url = new URL(link.getAttribute('href') ?? '')
  expect(url.origin).toBe('https://github.com')
  expect(url.pathname).toBe('/Producdevity/EmuReady/issues/new')
  expect([...url.searchParams.keys()]).toEqual(['template', 'title'])
  expect(url.searchParams.get('template')).toBe(template)
  expect(url.searchParams.get('title')).toBe(`[${hardwareType} Request]: `)
  expect(link).toHaveAttribute('target', '_blank')
  expect(link).toHaveAttribute('rel', 'noopener noreferrer')
})
