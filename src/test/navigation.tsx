import {
  createContext,
  type PropsWithChildren,
  startTransition,
  use,
  useContext,
  useLayoutEffect,
  useState,
} from 'react'

const SearchParamsContext = createContext(new URLSearchParams())

export function useSearchParams() {
  return useContext(SearchParamsContext)
}

interface Props extends PropsWithChildren {
  /** Holds back the page for a changed address until it resolves, like a slow phone. */
  slowPage?: Promise<void>
}

/** Follows the address like the Next.js router: as a transition after a history change. */
export function UrlProvider(props: Props) {
  const [initialSearch] = useState(window.location.search)
  const [search, setSearch] = useState(initialSearch)

  useLayoutEffect(() => {
    const history = window.history
    const pushState = history.pushState.bind(history)
    const replaceState = history.replaceState.bind(history)
    function follow() {
      startTransition(() => setSearch(window.location.search))
    }
    window.history.pushState = (...args) => {
      pushState(...args)
      follow()
    }
    window.history.replaceState = (...args) => {
      replaceState(...args)
      follow()
    }
    window.addEventListener('popstate', follow)
    return () => {
      window.removeEventListener('popstate', follow)
      Reflect.deleteProperty(history, 'pushState')
      Reflect.deleteProperty(history, 'replaceState')
    }
  }, [])

  if (props.slowPage && search !== initialSearch) use(props.slowPage)

  return (
    <SearchParamsContext value={new URLSearchParams(search)}>{props.children}</SearchParamsContext>
  )
}
