import { describe, expect, it } from 'vitest'
import { isPlainEnglish } from './plain-english'

describe('isPlainEnglish', () => {
  it.each([
    'Game loads but does not start properly.',
    'Works great with the default settings',
    'Crashes when you open the map. It’s fine after that.',
    'Runs at 60 FPS, some slowdowns in the first town 🎮',
  ])('recognizes %s', (note) => {
    expect(isPlainEnglish(note)).toBe(true)
  })

  it.each([
    'Baguette, croissant et ce genre de choses',
    'Funciona bien con la configuracion por defecto, no hay problemas',
    'Ele e perfeito mas nao consigo jogar porque quando abro o arquivo do jogo ele vai',
    'Het spel draait goed maar is soms wat traag in de stad',
    'Das Spiel ruckelt in der Stadt, sonst ist es in Ordnung',
    'Game lancar tanpa lag, setting default saja sudah cukup',
    'С модом на HD текстуры идет отлично',
    'The menu is fine, mais le jeu plante après la première scène du château',
    'Perfect 60 FPS',
  ])('leaves %s to the language detector', (note) => {
    expect(isPlainEnglish(note)).toBe(false)
  })
})
