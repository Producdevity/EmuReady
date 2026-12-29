import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { SENT_WHEN_PAGE_CLOSES } from './request-context'
import { SessionQueryProvider } from './SessionQueryProvider'
import { api } from './trpc-react'

afterEach(() => vi.unstubAllGlobals())

const INPUT = { id: '00000000-0000-4000-a000-000000000001' }

function Page() {
  const utils = api.useUtils()
  return (
    <>
      <button
        type="button"
        onClick={() => void utils.client.games.delete.mutate(INPUT, SENT_WHEN_PAGE_CLOSES)}
      >
        Send now
      </button>
      <button type="button" onClick={() => void utils.client.games.delete.mutate(INPUT)}>
        Send
      </button>
    </>
  )
}

it('sends a request that has to outlive the page alone and with keepalive', async () => {
  const send = vi
    .fn<typeof fetch>()
    .mockImplementation(() => Promise.resolve(Response.json({ result: { data: { json: null } } })))
  vi.stubGlobal('fetch', send)
  render(
    <SessionQueryProvider sessionId="session">
      <Page />
    </SessionQueryProvider>,
  )

  await userEvent.click(screen.getByRole('button', { name: 'Send now' }))
  expect(send).toHaveBeenCalledExactlyOnceWith(
    '/api/trpc/games.delete',
    expect.objectContaining({ method: 'POST', keepalive: true }),
  )

  await userEvent.click(screen.getByRole('button', { name: 'Send' }))
  await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2))
  expect(send.mock.lastCall?.[1]).not.toHaveProperty('keepalive')
})
