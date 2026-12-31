import { foldTitle, splitWords } from '@/features/games/title-match/server/title-words'

export function searchTitleOf(title: string): string {
  const words = splitWords(foldTitle(title))
  return ` ${words.join(' ')} ${words.join('')} `
}
