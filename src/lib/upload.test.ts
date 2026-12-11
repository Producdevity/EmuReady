// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const uploadMocks = vi.hoisted(() => ({
  deleteObject: vi.fn(),
  findUser: vi.fn(),
  putUpload: vi.fn(),
  updateUser: vi.fn(),
}))

vi.mock('@/server/db', () => ({
  prisma: { user: { findUnique: uploadMocks.findUser, update: uploadMocks.updateUser } },
}))

vi.mock('@/server/services/r2.service', () => ({
  deleteObject: uploadMocks.deleteObject,
}))

vi.mock('@/server/services/uploads.service', () => ({
  putUpload: uploadMocks.putUpload,
}))

const { uploadProfileImage } = await import('./upload')

const CLERK_ID = 'clerk_user_1'
const IMAGE_URL = 'https://media.example.com/uploads/profiles/avatar.png'

function formWith(file?: File | string) {
  const formData = new FormData()
  if (file !== undefined) formData.set('file', file)
  return formData
}

function createImageFile(name = 'avatar.png', type = 'image/png', size = 3) {
  return new File([new Uint8Array(size)], name, { type })
}

describe('uploadProfileImage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    uploadMocks.putUpload.mockResolvedValue({
      url: IMAGE_URL,
      bucket: 'uploads',
      key: 'uploads/profiles/avatar.png',
    })
    uploadMocks.deleteObject.mockResolvedValue(undefined)
    uploadMocks.findUser.mockResolvedValue({ profileImage: null })
    uploadMocks.updateUser.mockResolvedValue({})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('stores the image and saves it on the profile', async () => {
    await expect(
      uploadProfileImage(formWith(createImageFile('Avatar.PNG')), CLERK_ID),
    ).resolves.toEqual({ success: true, imageUrl: IMAGE_URL })

    expect(uploadMocks.putUpload).toHaveBeenCalledWith({
      directory: 'profiles',
      body: Buffer.from([0, 0, 0]),
      contentType: 'image/png',
      ext: 'png',
    })
    expect(uploadMocks.updateUser).toHaveBeenCalledWith({
      where: { clerkId: CLERK_ID },
      data: { profileImage: IMAGE_URL },
    })
    expect(uploadMocks.deleteObject).not.toHaveBeenCalled()
  })

  it.each([
    ['no file', undefined, 'No file uploaded'],
    ['text instead of a file', 'avatar.png', 'No file uploaded'],
    [
      'another file type',
      createImageFile('avatar.png', 'image/svg+xml'),
      'Uploaded file must be a valid image (JPG, PNG, GIF, or WebP)',
    ],
    [
      'another extension',
      createImageFile('avatar.html'),
      'Uploaded file must be a valid image (JPG, PNG, GIF, or WebP)',
    ],
    [
      'a file over 5MB',
      createImageFile('avatar.png', 'image/png', 5 * 1024 * 1024 + 1),
      'File size exceeds the 5MB limit',
    ],
  ])('refuses %s', async (_name, file, error) => {
    await expect(uploadProfileImage(formWith(file), CLERK_ID)).resolves.toEqual({
      success: false,
      error,
      status: 400,
    })
    expect(uploadMocks.putUpload).not.toHaveBeenCalled()
  })

  it('deletes the image when the profile update fails', async () => {
    uploadMocks.updateUser.mockRejectedValueOnce(new Error('database unavailable'))

    await expect(uploadProfileImage(formWith(createImageFile()), CLERK_ID)).resolves.toEqual({
      success: false,
      error: 'Failed to upload file',
      status: 500,
    })
    expect(uploadMocks.findUser).toHaveBeenCalledWith({
      where: { clerkId: CLERK_ID },
      select: { profileImage: true },
    })
    expect(uploadMocks.deleteObject).toHaveBeenCalledWith({
      bucket: 'uploads',
      key: 'uploads/profiles/avatar.png',
    })
  })

  it('keeps the image when the failed update was committed', async () => {
    uploadMocks.updateUser.mockRejectedValueOnce(new Error('connection lost after commit'))
    uploadMocks.findUser.mockResolvedValueOnce({ profileImage: IMAGE_URL })

    await expect(uploadProfileImage(formWith(createImageFile()), CLERK_ID)).resolves.toEqual({
      success: true,
      imageUrl: IMAGE_URL,
    })
    expect(uploadMocks.deleteObject).not.toHaveBeenCalled()
  })

  it('keeps the image when the profile cannot be checked', async () => {
    uploadMocks.updateUser.mockRejectedValueOnce(new Error('database unavailable'))
    uploadMocks.findUser.mockRejectedValueOnce(new Error('database unavailable'))

    await expect(uploadProfileImage(formWith(createImageFile()), CLERK_ID)).resolves.toEqual({
      success: false,
      error: 'Failed to upload file',
      status: 500,
    })
    expect(uploadMocks.deleteObject).not.toHaveBeenCalled()
  })
})
