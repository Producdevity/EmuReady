import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import RecentReleasesCard from './RecentReleasesCard'

const mocks = vi.hoisted(() => ({
  deleteRelease: vi.fn(),
  answers: [] as boolean[],
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
  toastWarning: vi.fn(),
}))

const release = {
  id: 'b7a0d1de-6f49-4d57-8f0c-3a1d5d3b2e11',
  channel: 'stable',
  versionCode: 12,
  versionName: '1.2.0',
  fileKey: 'android/stable/app.apk',
  fileSha256: 'a'.repeat(64),
  sizeBytes: 1000,
  createdAt: new Date().toISOString(),
}

vi.mock('@/lib/api', () => ({
  api: {
    useUtils: () => ({ adminReleases: { list: { invalidate: vi.fn() } } }),
    adminReleases: {
      list: { useQuery: () => ({ data: [release], isPending: false }) },
      delete: {
        useMutation: () => ({ mutateAsync: mocks.deleteRelease, isPending: false }),
      },
      publishLatest: { useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }) },
    },
  },
}))
vi.mock('@/lib/toast', () => ({
  default: {
    error: mocks.toastError,
    success: mocks.toastSuccess,
    warning: mocks.toastWarning,
  },
}))
vi.mock('@/components/ui', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useConfirmDialog: () => () => Promise.resolve(mocks.answers.shift() ?? false),
}))

async function deleteRelease() {
  render(<RecentReleasesCard />)
  fireEvent.click(screen.getByTitle('Delete release'))
  await waitFor(() => expect(mocks.deleteRelease).toHaveBeenCalled())
}

describe('deleting a release from the card', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.answers.length = 0
  })

  it('deletes the release and the file in one call', async () => {
    mocks.answers.push(true, true)
    mocks.deleteRelease.mockResolvedValue({
      id: release.id,
      fileDeleted: true,
      latestRepublished: null,
    })

    await deleteRelease()

    expect(mocks.deleteRelease).toHaveBeenCalledTimes(1)
    expect(mocks.deleteRelease).toHaveBeenCalledWith({ id: release.id, deleteFile: true })
    await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalledWith('File deleted from R2'))
  })

  it('does not claim the file was deleted when R2 deletion failed', async () => {
    mocks.answers.push(true, true)
    mocks.deleteRelease.mockResolvedValue({
      id: release.id,
      fileDeleted: false,
      latestRepublished: null,
    })

    await deleteRelease()

    await waitFor(() => expect(mocks.toastError).toHaveBeenCalled())
    expect(mocks.toastSuccess).not.toHaveBeenCalledWith('File deleted from R2')
  })

  it('warns when latest.json could not be republished', async () => {
    mocks.answers.push(true, false)
    mocks.deleteRelease.mockResolvedValue({
      id: release.id,
      fileDeleted: false,
      latestRepublished: false,
    })

    await deleteRelease()

    await waitFor(() => expect(mocks.toastWarning).toHaveBeenCalled())
  })
})
