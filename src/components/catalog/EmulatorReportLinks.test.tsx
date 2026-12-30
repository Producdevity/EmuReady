import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import EmulatorReportLinks from './EmulatorReportLinks'

function renderLinks(listings: number, pcListings: number) {
  render(<EmulatorReportLinks emulator={{ id: 'emulator-1', _count: { listings, pcListings } }} />)
  return screen.getAllByRole('listitem').map((item) => item.textContent)
}

describe('EmulatorReportLinks', () => {
  it('links to the Handheld Reports and the PC Reports', () => {
    expect(renderLinks(59, 1)).toEqual(['59 Handheld Reports', '1 PC Report'])
    expect(screen.getAllByRole('link')).toHaveLength(2)
  })

  it('keeps the line of a kind without reports, but does not link it', () => {
    expect(renderLinks(0, 8)).toEqual(['No Handheld Reports', '8 PC Reports'])
    expect(screen.getAllByRole('link')).toHaveLength(1)
  })
})
