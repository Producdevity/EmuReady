import { TailwindColor } from '@orm'

// Tailwind only keeps the variables whose full name is in the code.
const BADGE_COLORS: ReadonlyMap<string, string> = new Map(
  Object.entries({
    [TailwindColor.yellow]: 'var(--color-yellow-500)',
    [TailwindColor.lime]: 'var(--color-lime-500)',
    [TailwindColor.green]: 'var(--color-green-500)',
    [TailwindColor.emerald]: 'var(--color-emerald-500)',
    [TailwindColor.teal]: 'var(--color-teal-500)',
    [TailwindColor.cyan]: 'var(--color-cyan-500)',
    [TailwindColor.sky]: 'var(--color-sky-500)',
    [TailwindColor.blue]: 'var(--color-blue-500)',
    [TailwindColor.indigo]: 'var(--color-indigo-500)',
    [TailwindColor.violet]: 'var(--color-violet-500)',
    [TailwindColor.purple]: 'var(--color-purple-500)',
    [TailwindColor.fuchsia]: 'var(--color-fuchsia-500)',
    [TailwindColor.pink]: 'var(--color-pink-500)',
    [TailwindColor.rose]: 'var(--color-rose-500)',
    [TailwindColor.slate]: 'var(--color-slate-500)',
    [TailwindColor.gray]: 'var(--color-gray-500)',
    [TailwindColor.zinc]: 'var(--color-zinc-500)',
    [TailwindColor.neutral]: 'var(--color-neutral-500)',
    [TailwindColor.stone]: 'var(--color-stone-500)',
  } satisfies Record<TailwindColor, string>),
)

export function getBadgeColor(color: string): string {
  return BADGE_COLORS.get(color) ?? color
}

export function getSuccessRateBarColor(rate: number): string {
  if (rate >= 95) return 'bg-green-600'
  if (rate >= 85) return 'bg-green-500'
  if (rate >= 75) return 'bg-green-400'
  if (rate >= 65) return 'bg-lime-500'
  if (rate >= 55) return 'bg-yellow-400'
  if (rate >= 45) return 'bg-yellow-500'
  if (rate >= 35) return 'bg-orange-400'
  if (rate >= 25) return 'bg-orange-500'
  if (rate >= 15) return 'bg-red-400'
  if (rate >= 5) return 'bg-red-500'
  return 'bg-red-600'
}
