import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { PageWithMetadata } from './PageWithMetadata'

it('encodes JSON-LD for the script context without changing the underlying text', () => {
  const data = {
    '@type': 'Review',
    reviewBody: 'resolution=1080 <3 </script><script data-injected>alert(1)</script>',
  }
  const { container } = render(<PageWithMetadata structuredData={[data]}>Report</PageWithMetadata>)

  const content = container.querySelector('script[type="application/ld+json"]')?.textContent ?? ''
  expect(content).not.toContain('<')
  expect(JSON.parse(content)).toEqual(data)
  expect(container.querySelector('script[data-injected]')).toBeNull()
})
