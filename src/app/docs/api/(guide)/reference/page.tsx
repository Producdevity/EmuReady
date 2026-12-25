import { promises as fs } from 'node:fs'
import path from 'node:path'
import { type Metadata } from 'next'
import { notFound } from 'next/navigation'
import { MarkdownRenderer } from '@/components/ui/markdown/MarkdownRenderer'
import { logger } from '@/lib/logger'
import { generatePageMetadata } from '@/lib/seo/metadata'

const mobileApiDocPath = path.join(process.cwd(), 'docs', 'MOBILE_API.md')

// The title and the note for maintainers above the first section stay in the file.
async function loadMobileApiDocumentation(): Promise<string | null> {
  try {
    const markdown = await fs.readFile(mobileApiDocPath, 'utf8')
    return markdown.slice(markdown.indexOf('\n## '))
  } catch (error) {
    logger.error('Failed to load mobile API documentation markdown', error)
    return null
  }
}

export const metadata: Metadata = generatePageMetadata(
  'API Endpoints',
  'Every endpoint of the EmuReady API with its address.',
  '/docs/api/reference',
)

export default async function MobileApiReferencePage() {
  const markdown = await loadMobileApiDocumentation()

  if (!markdown) notFound()

  return (
    <>
      <h1 className="text-title">Endpoints</h1>
      <p className="mt-1 mb-8 text-soft">Every endpoint of the API with its address.</p>
      <MarkdownRenderer content={markdown} />
    </>
  )
}
