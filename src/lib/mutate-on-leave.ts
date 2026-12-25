import superjson from 'superjson'

/** Sends a mutation from a page that is being closed, where a normal request would be cancelled. */
export function mutateOnLeave(path: string, input?: unknown) {
  void fetch(`/api/trpc/${path}`, {
    method: 'POST',
    keepalive: true,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(superjson.serialize(input)),
  })
}
