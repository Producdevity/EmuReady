import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CreateReleaseCard from './CreateReleaseCard'

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  publish: vi.fn(),
  uploadUrl: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}))

vi.mock('@/lib/api', () => ({
  api: {
    useUtils: () => ({ adminReleases: { list: { invalidate: vi.fn() } } }),
    adminReleases: {
      create: { useMutation: () => ({ mutateAsync: mocks.create, isPending: false }) },
      publishLatest: { useMutation: () => ({ mutateAsync: mocks.publish, isPending: false }) },
      getUploadUrl: { useMutation: () => ({ mutateAsync: mocks.uploadUrl, isPending: false }) },
    },
  },
}))
vi.mock('@/lib/toast', () => ({
  default: { error: mocks.toastError, success: mocks.toastSuccess },
}))
vi.mock('@/app/admin/releases/utils/digestSha256', () => ({
  digestSha256: () => Promise.resolve('a'.repeat(64)),
}))

function fillVersionAndChooseFile() {
  fireEvent.change(screen.getByPlaceholderText('e.g. 1031'), { target: { value: '1031' } })
  fireEvent.change(screen.getByPlaceholderText('e.g. 0.10.31'), { target: { value: '0.10.31' } })
  const apk = new File(['apk'], 'emuready.apk', { type: 'application/vnd.android.package-archive' })
  const input = document.querySelector<HTMLInputElement>('input[type="file"]')
  if (!input) throw new Error('file input missing')
  fireEvent.change(input, { target: { files: [apk] } })
}

describe('creating a release', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.uploadUrl.mockResolvedValue({
      url: 'https://r2.test/upload',
      key: 'android/stable/a.apk',
    })
  })

  it('reports a rejected R2 upload and keeps the release uncreatable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 403 })))
    render(<CreateReleaseCard />)
    fillVersionAndChooseFile()

    fireEvent.click(screen.getByRole('button', { name: 'Upload to R2' }))

    await waitFor(() => expect(mocks.toastError).toHaveBeenCalled())
    expect(mocks.toastSuccess).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Create release' })).toBeDisabled()
    vi.unstubAllGlobals()
  })

  it('shows the server error when creating the release fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 200 })))
    mocks.create.mockRejectedValue(new Error('Version code already exists'))
    render(<CreateReleaseCard />)
    fillVersionAndChooseFile()
    fireEvent.click(screen.getByRole('button', { name: 'Upload to R2' }))
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Create release' })).toBeEnabled(),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Create release' }))

    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledWith('Version code already exists'),
    )
    expect(mocks.publish).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })

  it('publishes the release it just created', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 200 })))
    mocks.create.mockResolvedValue({ id: 'release-1' })
    render(<CreateReleaseCard />)
    fillVersionAndChooseFile()
    fireEvent.click(screen.getByRole('button', { name: 'Upload to R2' }))
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Create release' })).toBeEnabled(),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Create release' }))

    await waitFor(() => expect(mocks.publish).toHaveBeenCalledWith({ id: 'release-1' }))
    vi.unstubAllGlobals()
  })
})
