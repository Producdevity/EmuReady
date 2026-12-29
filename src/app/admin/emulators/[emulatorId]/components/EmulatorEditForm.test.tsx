import { readdirSync } from 'node:fs'
import path from 'node:path'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { type ComponentProps } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import toast from '@/lib/toast'
import { createApiWrapper } from '@/test/api'
import EmulatorEditForm from './EmulatorEditForm'

vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))

const emulator = {
  id: 'emulator-1',
  name: 'Eden',
  logo: 'eden.webp',
  description: 'A Switch emulator',
  repositoryUrl: 'https://example.com/repository',
  officialUrl: 'https://example.com',
  androidGithubRepoUrl: null,
  systems: [],
  verifiedDevelopers: [],
  customFieldDefinitions: [],
  _count: { pcListings: 0, listings: 0, systems: 0, customFieldDefinitions: 0 },
} satisfies ComponentProps<typeof EmulatorEditForm>['emulator']

const stored = {
  id: 'emulator-1',
  name: 'Eden',
  logo: 'eden.webp',
  description: 'A Switch emulator',
  repositoryUrl: 'https://example.com/repository',
  officialUrl: 'https://example.com',
  androidGithubRepoUrl: null,
}

const update = vi.fn<(input: unknown) => unknown>()

beforeEach(() => {
  vi.clearAllMocks()
  update.mockReset().mockReturnValue({})
})

function openForm(overrides: Partial<typeof emulator> = {}) {
  render(<EmulatorEditForm emulator={{ ...emulator, ...overrides }} />, {
    wrapper: createApiWrapper({ 'emulators.update': update }),
  })
}

function saveButton() {
  return screen.getByRole('button', { name: 'Save Changes' })
}

function enter(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

describe('EmulatorEditForm', () => {
  it('offers every emulator logo in public assets', () => {
    const logoNames = readdirSync(path.join(process.cwd(), 'public/assets/emulators'))
      .filter((file) => file.endsWith('.webp') && file !== 'default.webp')
      .map((file) => file.replace(/\.webp$/, ''))
    openForm()

    for (const name of logoNames) {
      expect(screen.getByTitle(name)).toBeInTheDocument()
    }
  })

  it('marks the WebP option selected for a stored PNG filename', () => {
    openForm({ logo: 'retroarch.png' })

    expect(screen.getByTitle('retroarch')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('Using: retroarch.png')).toBeInTheDocument()
  })

  it('saves the changed values together with the untouched ones', async () => {
    openForm()
    expect(saveButton()).toBeDisabled()

    enter('Emulator Name', 'Eden Nightly')
    fireEvent.click(screen.getByTitle('retroarch'))
    fireEvent.click(saveButton())

    await waitFor(() =>
      expect(update).toHaveBeenCalledExactlyOnceWith({
        ...stored,
        name: 'Eden Nightly',
        logo: 'retroarch.webp',
      }),
    )
    await waitFor(() => expect(toast.success).toHaveBeenCalledOnce())
    expect(saveButton()).toBeDisabled()
  })

  it('saves emptied fields as empty', async () => {
    openForm()
    fireEvent.click(screen.getByRole('button', { name: 'Clear logo' }))
    enter('Repository URL', '')
    fireEvent.click(saveButton())

    await waitFor(() =>
      expect(update).toHaveBeenCalledExactlyOnceWith({
        ...stored,
        logo: null,
        repositoryUrl: null,
      }),
    )
  })

  it('refuses an empty name', async () => {
    openForm()
    enter('Emulator Name', '')
    fireEvent.click(saveButton())

    expect(await screen.findByText('Emulator name is required')).toBeInTheDocument()
    expect(update).not.toHaveBeenCalled()
  })

  it('keeps the changes when saving fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    update.mockImplementation(() => {
      throw new Error('Eden Nightly already exists')
    })
    openForm()
    enter('Emulator Name', 'Eden Nightly')
    fireEvent.click(saveButton())

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Failed to update emulator: Eden Nightly already exists',
      ),
    )
    expect(screen.getByLabelText('Emulator Name')).toHaveValue('Eden Nightly')
    expect(saveButton()).toBeEnabled()
  })
})
