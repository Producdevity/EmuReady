import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { customField } from '@/features/emulators/custom-field-definitions/tests/fixtures'
import { createApiWrapper } from '@/test/api'
import { SettingsBoard } from './SettingsBoard'

const EMULATOR_ID = '00000000-0000-4000-a000-000000000001'
const GRAPHICS_ID = '00000000-0000-4000-a000-000000000011'
const AUDIO_ID = '00000000-0000-4000-a000-000000000012'
const ROW_HEIGHT = 50

function group(id: string, name: string, displayOrder: number) {
  const createdAt = new Date('2026-01-01T00:00:00Z')
  return {
    id,
    emulatorId: EMULATOR_ID,
    name,
    displayOrder,
    createdAt,
    updatedAt: createdAt,
    fields: [],
  }
}

// jsdom has no layout, so every handle gets a place in one column, in document order.
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    const handles = [...document.querySelectorAll('button[aria-roledescription="sortable"]')]
    const own = handles.filter((handle) => this.contains(handle))
    const first = own[0] ?? this.closest('li')?.querySelector('button') ?? null
    const index = Math.max(0, first ? handles.indexOf(first) : 0)
    return new DOMRect(0, index * ROW_HEIGHT, 200, Math.max(1, own.length) * ROW_HEIGHT)
  })
})

afterEach(() => vi.restoreAllMocks())

it('moves a group past the settings of the next one with the keyboard', async () => {
  const updateOrder = vi.fn().mockResolvedValue({ success: true })
  const groups = [group(GRAPHICS_ID, 'Graphics', 0), group(AUDIO_ID, 'Audio', 1)]
  const settings = ['Driver', 'Resolution', 'Volume'].map((label, index) =>
    customField({
      id: `00000000-0000-4000-a000-00000000002${index}`,
      label,
      categoryId: index < 2 ? GRAPHICS_ID : AUDIO_ID,
      categoryOrder: index % 2,
    }),
  )
  render(
    <SettingsBoard
      emulatorId={EMULATOR_ID}
      settings={settings}
      groups={groups}
      openId={undefined}
      onOpen={vi.fn()}
      onAdd={vi.fn()}
    />,
    {
      wrapper: createApiWrapper({
        'customFieldCategories.updateOrder': updateOrder,
        'customFieldCategories.getByEmulator': vi.fn().mockResolvedValue(groups),
      }),
    },
  )
  const user = userEvent.setup()

  screen.getByRole('button', { name: 'Move group Graphics' }).focus()
  await user.keyboard(' ')
  await waitFor(() =>
    expect(screen.getByRole('status')).toHaveTextContent('Group Graphics is over Group Graphics.'),
  )
  await user.keyboard('{ArrowDown}')
  await waitFor(() =>
    expect(screen.getByRole('status')).toHaveTextContent('Group Graphics is over Group Audio.'),
  )
  await user.keyboard(' ')

  await waitFor(() =>
    expect(updateOrder).toHaveBeenCalledWith([
      { id: AUDIO_ID, displayOrder: 0 },
      { id: GRAPHICS_ID, displayOrder: 1 },
    ]),
  )
})
