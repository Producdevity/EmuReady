/** Describes the page of a game to search engines and in link previews. */
export function getGameDescription(game: { title: string; system: { name: string } }) {
  return `How ${game.title} for ${game.system.name} runs on handhelds, phones and PCs: Compatibility Reports with rating, emulator and settings.`
}
