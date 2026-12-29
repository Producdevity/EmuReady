import { render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { pickChoice } from '@/test/choices'
import { LegalPage } from './LegalPage'

const push = vi.hoisted(() => vi.fn())
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))

it('leads from the contents to every section', () => {
  const { container } = render(
    <LegalPage
      title="Terms of Service"
      updatedOn="April 1, 2026"
      sections={[
        { title: '1. User Accounts', content: <p>First</p> },
        { title: "2. Children's Privacy", content: <p>Second</p> },
      ]}
    />,
  )

  const contents = within(screen.getByRole('navigation', { name: 'On this page' }))
  const hrefs = contents.getAllByRole('link').map((link) => link.getAttribute('href'))
  expect(hrefs).toEqual(['#user-accounts', '#children-s-privacy'])
  for (const href of hrefs) expect(container.querySelector(String(href))).toBeInTheDocument()

  pickChoice(contents.getByRole('combobox'), "2. Children's Privacy")
  expect(push).toHaveBeenCalledExactlyOnceWith('#children-s-privacy')
})
