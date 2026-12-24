import { getFirstLetter } from '@/components/catalog/first-letter'

interface Brand {
  name: string
  _count: { devices: number }
}

export interface BrandLetter {
  letter: string
  page: number
}

/** The list page on which each first letter starts. The brands come in the order of the list. */
export function getBrandLetters(brands: readonly Brand[], pageSize: number): BrandLetter[] {
  const letters: BrandLetter[] = []
  let devicesBefore = 0

  for (const brand of brands) {
    if (brand._count.devices === 0) continue
    const letter = getFirstLetter(brand.name)
    if (letters.at(-1)?.letter !== letter) {
      letters.push({ letter, page: Math.floor(devicesBefore / pageSize) + 1 })
    }
    devicesBefore += brand._count.devices
  }

  return letters
}
