import { type AppRelease } from '@/app/downloads/useReleaseDownload'
import { Section } from '@/components/ui'
import { Checksum } from './Checksum'

interface Props {
  release: AppRelease
}

export function FileCheck(props: Props) {
  const { release } = props
  const fileName = release.apkUrl.split('/').at(-1) ?? 'emuready.apk'

  return (
    <Section title="Check the file">
      <Checksum fileName={fileName} value={release.sha256} />
      <p className="mt-3 px-1 text-sm text-soft">
        Compare it with the checksum of your file. On Windows:{' '}
        <code className="wrap-anywhere">certutil -hashfile {fileName} SHA256</code>. On macOS and
        Linux: <code className="wrap-anywhere">shasum -a 256 {fileName}</code>.
      </p>
    </Section>
  )
}
