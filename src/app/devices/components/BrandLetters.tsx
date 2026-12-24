import { type BrandLetter } from '@/app/devices/brand-letters'

interface Props {
  letters: readonly BrandLetter[]
  onPick: (letter: BrandLetter) => void
}

export function BrandLetters(props: Props) {
  return (
    <nav aria-label="Brands by first letter" className="flex flex-wrap gap-0.5">
      {props.letters.map((entry) => (
        <button
          key={entry.letter}
          type="button"
          onClick={() => props.onPick(entry)}
          className="h-8.5 min-w-7.5 cursor-pointer rounded-[0.625rem] text-[0.9375rem] font-semibold text-soft hover:bg-well hover:text-ink pointer-coarse:h-10 pointer-coarse:min-w-9"
        >
          {entry.letter}
        </button>
      ))}
    </nav>
  )
}
