'use client'

import * as Sentry from '@sentry/nextjs'
import { useEffect, useSyncExternalStore } from 'react'
import { Input } from '@/components/ui/form/Input'
import { REPORT_KINDS } from '@/data/report-kinds'
import storageKeys from '@/data/storageKeys'
import { reloadAfterCrash } from '@/lib/reload-after-crash'

/** The styles of the app can be what failed, so this page brings its own. */
const STYLES = `
  .crash {
    box-sizing: border-box;
    display: grid;
    place-items: center;
    min-height: 100dvh;
    margin: 0;
    padding: 16px;
    background: light-dark(#e9edf3, #1b1f27);
    color: light-dark(#121826, #f2f5fa);
    font: 16px/1.5 system-ui, sans-serif;
  }
  .crash main {
    box-sizing: border-box;
    width: 100%;
    max-width: 460px;
    padding: 28px;
    border-radius: 24px;
    background: light-dark(#f1f5f9, #282d39);
    box-shadow: 0 6px 22px light-dark(rgb(118 134 164 / 0.34), rgb(0 0 0 / 0.4));
  }
  .crash h1 { margin: 0; font-size: 28px; font-weight: 700; line-height: 1.2; }
  .crash p { margin: 8px 0 20px; color: light-dark(#535e72, #aeb7c7); }
  .crash form, .crash nav { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 12px; }
  .crash input, .crash button, .crash a {
    box-sizing: border-box;
    min-height: 46px;
    padding: 10px 18px;
    border: 0;
    border-radius: 18px;
    background: transparent;
    box-shadow:
      -4px -4px 8px light-dark(#ffffff, rgb(255 255 255 / 0.05)),
      3px 4px 8px light-dark(rgb(118 134 164 / 0.34), rgb(0 0 0 / 0.42));
    color: inherit;
    font: inherit;
    text-decoration: none;
  }
  .crash form { flex-wrap: nowrap; }
  .crash form > div { flex: 1; min-width: 0; }
  .crash input {
    width: 100%;
    background: light-dark(#e6eaf1, #13161c);
    box-shadow: inset 3px 3px 7px light-dark(rgb(118 134 164 / 0.34), rgb(0 0 0 / 0.5));
  }
  .crash input::placeholder { color: light-dark(#535e72, #aeb7c7); opacity: 1; }
  .crash button, .crash a { cursor: pointer; font-weight: 600; }
  .crash .main-action {
    width: 100%;
    background: light-dark(#2747ff, #4a62f0);
    color: #ffffff;
  }
  @supports not (color: light-dark(#fff, #000)) {
    .crash .main-action { border: 1px solid; color: inherit; }
  }
  .crash :focus-visible { outline: 3px solid light-dark(#2747ff, #9db0ff); outline-offset: 2px; }
`

const PAGES = [
  { label: 'Games', href: '/games' },
  ...Object.values(REPORT_KINDS).map((kind) => ({ label: `${kind.label}s`, href: kind.path })),
]

const subscribeToNothing = () => () => {}

function readChosenTheme() {
  try {
    const theme = localStorage.getItem(storageKeys.theme)
    return theme === 'light' || theme === 'dark' ? theme : undefined
  } catch {
    return undefined
  }
}

interface Props {
  error: Error & { digest?: string }
}

export default function GlobalError(props: Props) {
  const theme = useSyncExternalStore(subscribeToNothing, readChosenTheme, () => undefined)

  useEffect(() => {
    Sentry.captureException(props.error)
    reloadAfterCrash()
  }, [props.error])

  return (
    <html lang="en" style={{ colorScheme: theme ?? 'light dark' }}>
      <body className="crash">
        <title>Something went wrong | EmuReady</title>
        <style>{STYLES}</style>
        <main>
          <h1>Something went wrong</h1>
          <p>This page stopped working. Reload it, or go to another page.</p>
          <button type="button" className="main-action" onClick={() => window.location.reload()}>
            Reload
          </button>
          <form action="/games">
            <input type="hidden" name="listingFilter" value="all" />
            <Input
              type="search"
              name="search"
              aria-label="Search games"
              placeholder="Search games"
            />
            <button type="submit">Search</button>
          </form>
          <nav aria-label="Other pages">
            {PAGES.map((page) => (
              <a key={page.href} href={page.href}>
                {page.label}
              </a>
            ))}
          </nav>
        </main>
      </body>
    </html>
  )
}
