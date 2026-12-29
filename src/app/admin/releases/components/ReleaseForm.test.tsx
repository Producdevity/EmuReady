import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import { ReleaseForm } from './ReleaseForm'

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn() }))
vi.mock('@/lib/toast', () => ({ default: toast }))
vi.mock('@/app/admin/releases/utils/digestSha256', () => ({
  digestSha256: async () => 'a'.repeat(64),
}))
const upload = vi.hoisted(() => vi.fn())
vi.mock('@/app/admin/releases/utils/uploadApk', () => ({ uploadApk: upload }))

const getUploadUrl = vi.fn<(input: unknown) => unknown>()
const create = vi.fn<(input: unknown) => unknown>()
const publish = vi.fn<(input: unknown) => unknown>()

beforeEach(() => {
  vi.clearAllMocks()
  upload.mockResolvedValue(undefined)
  getUploadUrl.mockResolvedValue({
    url: 'https://r2.test/upload',
    key: 'android/stable/emuready.apk',
  })
  create.mockResolvedValue({ id: 'release-1' })
  publish.mockResolvedValue({ latestUrl: 'https://cdn.test/latest.json' })
})

const apk = () => new File(['apk'], 'emuready.apk')

function showForm(file = apk()) {
  render(<ReleaseForm />, {
    wrapper: createApiWrapper({
      'adminReleases.getUploadUrl': getUploadUrl,
      'adminReleases.create': create,
      'adminReleases.publishLatest': publish,
    }),
  })
  fireEvent.change(screen.getByLabelText('Version'), { target: { value: '1.15.0' } })
  fireEvent.change(screen.getByLabelText('Build number'), { target: { value: '11500' } })
  fireEvent.drop(screen.getByTestId('apk-drop'), { dataTransfer: { files: [file] } })
}

const submit = () => userEvent.click(screen.getByRole('button', { name: 'Add release' }))

describe('ReleaseForm', () => {
  it('uploads the file, adds the release and offers it as the update', async () => {
    showForm()
    await submit()

    await waitFor(() => expect(publish).toHaveBeenCalledWith({ id: 'release-1' }))
    expect(getUploadUrl).toHaveBeenCalledWith({
      channel: 'stable',
      versionName: '1.15.0',
      versionCode: 11500,
    })
    expect(upload).toHaveBeenCalledWith('https://r2.test/upload', expect.any(File), {
      signal: expect.any(AbortSignal),
      onProgress: expect.any(Function),
    })
    expect(create).toHaveBeenCalledWith({
      channel: 'stable',
      versionName: '1.15.0',
      versionCode: 11500,
      fileKey: 'android/stable/emuready.apk',
      fileSha256: 'a'.repeat(64),
      sizeBytes: 3,
      notes: undefined,
    })
    expect(screen.getByLabelText('Version')).toHaveValue('')
  })

  it('adds nothing when the upload is refused', async () => {
    upload.mockRejectedValue(new Error('The file storage refused the upload, status 403.'))
    showForm()
    await submit()

    expect(await screen.findByRole('alert')).toHaveTextContent('status 403')
    expect(create).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Version')).toHaveValue('1.15.0')
  })

  it('does not upload the file again when only the release was refused', async () => {
    create.mockRejectedValue(new Error('The server is busy'))
    showForm()
    await submit()
    expect(await screen.findByRole('alert')).toHaveTextContent('The server is busy')
    expect(publish).not.toHaveBeenCalled()

    await submit()
    await waitFor(() => expect(create).toHaveBeenCalledTimes(2))
    expect(upload).toHaveBeenCalledOnce()

    fireEvent.change(screen.getByLabelText('Build number'), { target: { value: '11501' } })
    await submit()
    await waitFor(() => expect(create).toHaveBeenCalledTimes(3))
    expect(upload).toHaveBeenCalledTimes(2)
  })

  it('says when the release was added but is not offered', async () => {
    publish.mockRejectedValue(new Error('R2 is down'))
    showForm()
    await submit()
    await waitFor(() =>
      expect(toast.warning).toHaveBeenCalledWith(expect.stringContaining('Publish it from')),
    )
  })

  it('stays filled in when the upload is cancelled', async () => {
    upload.mockImplementation(
      (_url: string, _file: File, { signal }: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => reject(signal.reason))
        }),
    )
    showForm()
    await submit()
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel upload' }))
    expect(await screen.findByRole('button', { name: 'Add release' })).toBeEnabled()
    expect(screen.getByText('emuready.apk')).toBeVisible()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(create).not.toHaveBeenCalled()
  })

  it('refuses another kind of file', async () => {
    showForm(new File(['zip'], 'emuready.zip'))
    expect(screen.getByRole('alert')).toHaveTextContent('emuready.zip is not an APK file.')
    await submit()
    expect(upload).not.toHaveBeenCalled()
  })
})
