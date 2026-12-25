export const APK_TYPE = 'application/vnd.android.package-archive'

interface Options {
  signal: AbortSignal
  /** Gets the finished part, from 0 to 1. */
  onProgress: (share: number) => void
}

/** `fetch` can't tell how far an upload is, so this uses the older request. */
export function uploadApk(url: string, file: File, options: Options): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('PUT', url)
    request.setRequestHeader('Content-Type', APK_TYPE)
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) options.onProgress(event.loaded / event.total)
    }
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) resolve()
      else reject(new Error(`The file storage refused the upload, status ${request.status}.`))
    }
    request.onerror = () => reject(new Error('The file storage could not be reached.'))
    request.onabort = () => reject(new DOMException('The upload was cancelled.', 'AbortError'))
    options.signal.addEventListener('abort', () => request.abort(), { once: true })
    request.send(file)
  })
}
