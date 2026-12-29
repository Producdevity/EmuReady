/** Some names already start with the manufacturer, such as "AMD Z1 Extreme". */
export function getSocLabel(soc: { manufacturer?: string; name: string }): string {
  if (!soc.manufacturer) return soc.name
  const startsWithManufacturer = `${soc.name} `
    .toLowerCase()
    .startsWith(`${soc.manufacturer} `.toLowerCase())
  return startsWithManufacturer ? soc.name : `${soc.manufacturer} ${soc.name}`
}
