export const toggleStyles = {
  // The pseudo-element makes the touch area at least 44px high and wide.
  track:
    'relative inline-flex shrink-0 cursor-pointer items-center rounded-full bg-well px-0.75 shadow-sunken transition-colors after:absolute after:top-1/2 after:left-1/2 after:size-full after:-translate-1/2 after:content-[""] disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-fill data-[state=checked]:shadow-none data-[state=mixed]:bg-fill/72 data-[state=mixed]:shadow-none pointer-coarse:after:size-11',
  thumb:
    'pointer-events-none grid place-items-center rounded-full bg-switch-face shadow-low transition-transform duration-280 ease-spring',
  sizes: {
    sm: { track: 'h-6 w-10.5', thumb: 'size-4.5 data-[state=checked]:translate-x-4.5' },
    md: {
      track: 'h-7.5 w-13',
      thumb: 'size-6 data-[state=checked]:translate-x-5.5 data-[state=mixed]:translate-x-2.75',
    },
  },
}
