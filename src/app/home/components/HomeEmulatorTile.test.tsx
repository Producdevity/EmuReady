import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { HomeEmulatorTile } from './HomeEmulatorTile'

it('links an emulator with its systems and the reports of both kinds', () => {
  render(
    <HomeEmulatorTile
      emulator={{
        id: 'eden',
        name: 'Eden',
        logo: null,
        description: null,
        systems: ['Nintendo Switch', 'Nintendo Switch 2'],
        _count: { listings: 1940, pcListings: 88 },
        listingCount: 1940,
      }}
    />,
  )
  expect(screen.getByRole('link')).toHaveAccessibleName(
    /Eden\s*Switch and Switch 2\s*2,028 reports/,
  )
})
