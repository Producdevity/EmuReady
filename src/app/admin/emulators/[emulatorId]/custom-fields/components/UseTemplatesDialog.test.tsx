import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import { CustomFieldType } from '@orm'
import { UseTemplatesDialog } from './UseTemplatesDialog'

it('describes a template with the type of its settings and which are required', async () => {
  render(
    <UseTemplatesDialog
      emulatorId="eden"
      usedNames={new Set()}
      onAdded={vi.fn()}
      onClose={vi.fn()}
    />,
    {
      wrapper: createApiWrapper({
        'customFieldTemplates.get': () => [
          {
            id: 'driver',
            name: 'Driver',
            description: 'For emulators with a custom driver',
            fields: [
              {
                name: 'driver',
                label: 'Driver Version',
                type: CustomFieldType.TEXT,
                isRequired: true,
              },
              { name: 'docked', label: 'Docked', type: CustomFieldType.BOOLEAN, isRequired: false },
            ],
          },
        ],
      }),
    },
  )

  expect(await screen.findByText('For emulators with a custom driver')).toBeVisible()
  expect(screen.getByText(/^Driver Version \(.+, required\), Docked \([^,]+\)$/)).toBeVisible()
})
