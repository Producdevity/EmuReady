import { render, screen } from '@testing-library/react'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, it, expect, vi } from 'vitest'
import useMounted from './useMounted'

describe('useMounted', () => {
  it('uses the server snapshot during SSR and hydration, then displays the client snapshot', () => {
    function MountedIndicator() {
      return useMounted() ? 'Client content' : 'Server content'
    }
    const element = createElement(MountedIndicator)
    const markup = renderToString(element)
    expect(markup).toBe('Server content')
    const container = document.createElement('div')
    container.innerHTML = markup
    document.body.append(container)

    const onRecoverableError = vi.fn()
    render(element, { container, hydrate: true, onRecoverableError })
    expect(onRecoverableError).not.toHaveBeenCalled()
    expect(screen.getByText('Client content')).toBeInTheDocument()
  })
})
