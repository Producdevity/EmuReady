import { describe, expect, it } from 'vitest'
import { findAddedComments } from './added-comments'

function added(before: string, after: string) {
  return findAddedComments(
    [{ path: 'before.tsx', text: before }],
    [{ path: 'after.tsx', text: after }],
  ).map(({ line, text }) => `${line} ${text}`)
}

describe('findAddedComments', () => {
  it('finds every kind of comment with its line', () => {
    const code = [
      '// at the top',
      'const a = 1 // after code',
      '/**',
      ' * Over two lines.',
      ' */',
      'function View(/* in the arguments */) {',
      '  return <p>{/* in the markup */}</p>',
      '}',
      '// at the end',
    ].join('\n')

    expect(added('', code)).toEqual([
      '1 // at the top',
      '2 // after code',
      '3 /** * Over two lines. */',
      '6 /* in the arguments */',
      '7 /* in the markup */',
      '9 // at the end',
    ])
  })

  it('ignores slashes in text, addresses, templates and patterns', () => {
    const code = [
      "const address = 'https://example.com' + `//${address}/* no */`",
      'const pattern = /[/*]/.source',
      'const view = <p>// text <b>/* text */</b> // text</p>',
    ].join('\n')

    expect(added('', code)).toEqual([])
  })

  it('leaves out comments that were there before, also after a move', () => {
    expect(added('// kept\nconst a = 1', 'const b = 2\n// kept')).toEqual([])
  })

  it('reports a changed comment and an extra copy of an existing one', () => {
    expect(added('// old\n// same', '// new\n// same\n// same')).toEqual(['1 // new', '3 // same'])
  })
})
