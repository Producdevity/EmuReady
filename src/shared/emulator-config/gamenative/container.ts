export type ContainerVariant = 'bionic' | 'glibc'

/** Files without a variant only reveal it through their Wine build. */
export function findContainerVariant(
  containerVariant: unknown,
  wineVersion: unknown,
): ContainerVariant {
  if (containerVariant === 'glibc' || containerVariant === 'bionic') return containerVariant
  return typeof wineVersion === 'string' && wineVersion.startsWith('wine-') ? 'glibc' : 'bionic'
}
