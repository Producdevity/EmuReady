import { expect, it } from 'vitest'
import { sanitizeBio } from './sanitization'

it.each([
  { bio: '', clean: '' },
  { bio: '  I love 3 < 4 games.  ', clean: 'I love 3 < 4 games.' },
  { bio: 'I <b>work</b> with <p>React</p>.', clean: 'I work with React.' },
  { bio: 'Bio <script>alert("XSS")</script> here', clean: 'Bio alert("XSS") here' },
  { bio: '<a href="javascript:alert(1)">Site</a>', clean: 'Site' },
  { bio: 'JAVASCRIPT:alert(1) data:text/html,x', clean: 'alert(1) text/html,x' },
  { bio: 'Bio <div unclosed <script>alert(1)', clean: 'Bio alert(1)' },
])('turns the bio "$bio" into "$clean"', ({ bio, clean }) => {
  expect(sanitizeBio(bio)).toBe(clean)
})
