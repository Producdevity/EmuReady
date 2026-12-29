import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import { ReleaseList } from './ReleaseList'

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn() }))
vi.mock('@/lib/toast', () => ({ default: toast }))

const ID = 'b7a0d1de-6f49-4d57-8f0c-3a1d5d3b2e11'
const deleteRelease = vi.fn<(input: unknown) => unknown>()
const publish = vi.fn<(input: unknown) => unknown>()

beforeEach(() => {
  vi.clearAllMocks()
  publish.mockResolvedValue({ latestUrl: 'https://cdn.test/latest.json' })
})

async function showList() {
  render(<ReleaseList />, {
    wrapper: createApiWrapper({
      'adminReleases.list': () => [
        {
          id: ID,
          channel: 'stable',
          versionCode: 12,
          versionName: '1.2.0',
          fileKey: 'android/stable/app.apk',
          fileSha256: 'a'.repeat(64),
          sizeBytes: 1000,
          notes: 'Faster start',
          createdAt: new Date('2026-12-18T00:00:00Z'),
        },
      ],
      'adminReleases.delete': deleteRelease,
      'adminReleases.publishLatest': publish,
    }),
  })
  await screen.findByText('1.2.0')
}

async function confirmDelete(withFile: boolean) {
  await showList()
  await userEvent.click(screen.getByRole('button', { name: 'Actions for 1.2.0' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
  const dialog = await screen.findByRole('dialog', { name: 'Delete release 1.2.0?' })
  if (withFile) await userEvent.click(within(dialog).getByRole('switch'))
  await userEvent.click(within(dialog).getByRole('button', { name: 'Delete release' }))
}

describe('ReleaseList', () => {
  it('publishes a release', async () => {
    await showList()
    await userEvent.click(screen.getByRole('button', { name: 'Publish 1.2.0' }))
    await waitFor(() => expect(publish).toHaveBeenCalledWith({ id: ID }))
  })

  it('deletes the release and the file in one call', async () => {
    deleteRelease.mockResolvedValue({ id: ID, fileDeleted: true, latestRepublished: null })
    await confirmDelete(true)
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('1.2.0 deleted'))
    expect(deleteRelease).toHaveBeenCalledExactlyOnceWith({ id: ID, deleteFile: true })
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('says when the file is still there', async () => {
    deleteRelease.mockResolvedValue({ id: ID, fileDeleted: false, latestRepublished: null })
    await confirmDelete(true)
    await waitFor(() => expect(toast.error).toHaveBeenCalled())
  })

  it('warns when latest.json may still offer the deleted release', async () => {
    deleteRelease.mockResolvedValue({ id: ID, fileDeleted: false, latestRepublished: false })
    await confirmDelete(false)
    await waitFor(() => expect(toast.warning).toHaveBeenCalled())
    expect(deleteRelease).toHaveBeenCalledWith({ id: ID, deleteFile: false })
    expect(toast.error).not.toHaveBeenCalled()
  })
})
