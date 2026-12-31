import { Download, ExternalLink } from 'lucide-react'
import { type Metadata } from 'next'
import Link from 'next/link'
import { Button } from '@/components/ui/Button'
import { Section } from '@/components/ui/Section'
import { generatePageMetadata } from '@/lib/seo/metadata'
import { CodeBlock } from './CodeBlock'
import { ReportLinkSection } from './ReportLinkSection'

export const metadata: Metadata = generatePageMetadata(
  'API',
  'How to read Compatibility Reports, games, devices and emulators with the EmuReady API.',
  '/docs/api',
)

const EXAMPLE_INPUT = { json: { search: 'mario', limit: 20 } }
const EXAMPLE_REQUEST = `curl "https://www.emuready.com/api/mobile/trpc/listings.get?input=${encodeURIComponent(JSON.stringify(EXAMPLE_INPUT))}" \\
  -H "User-Agent: MyApp/1.0"`

export default function ApiDocsPage() {
  return (
    <>
      <h1 className="text-title">EmuReady API</h1>
      <p className="mt-1 text-soft">
        The API of the EmuReady app. Its limits and answers can change with the app.
      </p>
      <div className="mt-8 space-y-8">
        <Section title="Address">
          <CodeBlock>https://www.emuready.com/api/mobile/trpc/&lt;endpoint&gt;</CodeBlock>
          <p className="mt-3">
            Reading uses GET with the input as JSON in the address. Changing something uses POST
            with the input as JSON in the body.
          </p>
        </Section>
        <Section title="Example">
          <CodeBlock>{EXAMPLE_REQUEST}</CodeBlock>
          <p className="mt-3">
            Finds Handheld Reports for games with &ldquo;mario&rdquo; in the title. The data is in{' '}
            <code>result.data.json</code>.
          </p>
        </Section>
        <Section title="Authentication">
          <p>
            Most endpoints that only read need none. Send the session token of a user for the
            others, and your API key in <code>x-api-key</code> if you have one.
          </p>
          <CodeBlock className="mt-3">Authorization: Bearer &lt;session token&gt;</CodeBlock>
        </Section>
        <ReportLinkSection />
        <div className="flex flex-wrap gap-3">
          <Button asChild icon={ExternalLink}>
            <Link href="/docs/api/swagger">Try the API</Link>
          </Button>
          <Button asChild variant="secondary" icon={Download}>
            <a href="/api-docs/mobile-openapi.json" download>
              OpenAPI file
            </a>
          </Button>
        </div>
      </div>
    </>
  )
}
