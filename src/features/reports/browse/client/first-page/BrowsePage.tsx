import { type ReactNode, Suspense } from 'react'
import { FirstView } from './FirstView'
import { SavedListCheck } from './SavedListCheck'

interface Props {
  skeleton: ReactNode
  /** The list, which can get its first rows from the server. */
  children: ReactNode
}

export function BrowsePage(props: Props) {
  return (
    <>
      <SavedListCheck />
      <Suspense fallback={props.skeleton}>
        <FirstView skeleton={props.skeleton}>{props.children}</FirstView>
      </Suspense>
    </>
  )
}
