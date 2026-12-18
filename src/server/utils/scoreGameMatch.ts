function scoreGameMatch(gameName: string, searchQuery: string): number {
  const normalizedGameName = gameName.toLowerCase().trim()
  const normalizedQuery = searchQuery.toLowerCase().trim()

  if (normalizedGameName === normalizedQuery) return 1000

  if (normalizedGameName.startsWith(normalizedQuery)) return 900

  const queryWords = normalizedQuery.split(/\s+/).filter((word) => word.length > 0)
  const gameWords = normalizedGameName.split(/\s+/).filter((word) => word.length > 0)

  const matchingWords = queryWords.filter((queryWord) =>
    gameWords.some((gameWord) => gameWord.includes(queryWord)),
  )

  if (matchingWords.length === queryWords.length) {
    let lastIndex = -1
    let inOrder = true

    for (const queryWord of queryWords) {
      const foundIndex = gameWords.findIndex(
        (gameWord, index) => index > lastIndex && gameWord.includes(queryWord),
      )

      if (foundIndex <= lastIndex) {
        inOrder = false
        break
      }
      lastIndex = foundIndex
    }

    return inOrder ? 800 : 750
  }

  if (matchingWords.length > 0) {
    const matchRatio = matchingWords.length / queryWords.length
    return 500 + matchRatio * 200
  }

  return 0
}

export default scoreGameMatch
