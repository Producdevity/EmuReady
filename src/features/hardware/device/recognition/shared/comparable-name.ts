/** A name without spelling differences: "Galaxy S25+" and "GALAXY  s25+" are the same. */
export function comparableName(name: string): string {
  return name.toLowerCase().replaceAll(/[^\p{L}\p{N}+]/gu, '')
}
