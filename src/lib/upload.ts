import { prisma } from '@/server/db'
import { deleteObject } from '@/server/services/r2.service'
import { putUpload, type StoredUpload } from '@/server/services/uploads.service'
import { IMAGE_EXTENSIONS, type ImageExtension } from '@/utils/imageValidation'

const MAX_FILE_SIZE = 5 * 1024 * 1024
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']

type ProfileImageUploadResult =
  | { success: true; imageUrl: string }
  | { success: false; error: string; status: number }

function getImageExtension(file: File): ImageExtension | null {
  if (!ALLOWED_MIME_TYPES.includes(file.type)) return null

  const extension = file.name.split('.').pop()?.toLowerCase()
  return IMAGE_EXTENSIONS.find((allowed) => allowed === extension) ?? null
}

async function deleteOrphanedUpload(upload: StoredUpload) {
  try {
    await deleteObject({ bucket: upload.bucket, key: upload.key })
  } catch (error) {
    console.error('Failed to delete orphaned profile upload:', error)
  }
}

async function saveProfileImage(clerkId: string, upload: StoredUpload) {
  try {
    await prisma.user.update({ where: { clerkId }, data: { profileImage: upload.url } })
  } catch (updateError) {
    // The update can be committed even though its response got lost.
    let savedImage: string | null | undefined
    try {
      const user = await prisma.user.findUnique({
        where: { clerkId },
        select: { profileImage: true },
      })
      savedImage = user?.profileImage
    } catch (verificationError) {
      console.error('Failed to verify profile upload persistence:', verificationError)
      throw updateError
    }

    if (savedImage === upload.url) return

    await deleteOrphanedUpload(upload)
    throw updateError
  }
}

export async function uploadProfileImage(
  formData: FormData,
  clerkId: string,
): Promise<ProfileImageUploadResult> {
  const file = formData.get('file')
  if (!(file instanceof File)) return { success: false, error: 'No file uploaded', status: 400 }

  const extension = getImageExtension(file)
  if (!extension) {
    return {
      success: false,
      error: 'Uploaded file must be a valid image (JPG, PNG, GIF, or WebP)',
      status: 400,
    }
  }

  if (file.size > MAX_FILE_SIZE) {
    return { success: false, error: 'File size exceeds the 5MB limit', status: 400 }
  }

  try {
    const upload = await putUpload({
      directory: 'profiles',
      body: Buffer.from(await file.arrayBuffer()),
      contentType: file.type,
      ext: extension,
    })
    await saveProfileImage(clerkId, upload)

    return { success: true, imageUrl: upload.url }
  } catch (error) {
    console.error('Error uploading profile image:', error)
    return { success: false, error: 'Failed to upload file', status: 500 }
  }
}
