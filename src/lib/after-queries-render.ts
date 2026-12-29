import { notifyManager } from '@tanstack/react-query'

/** Resolves when components have the data of the queries that finished before this call. */
export function afterQueriesRender(): Promise<void> {
  return new Promise((resolve) => notifyManager.schedule(resolve))
}
