/** Opens the closed group of settings around a field and gives the field the focus. */
export function showReportField(name: string) {
  const field = document.getElementById(name)
  const group = field?.closest('details')
  if (group) group.open = true

  const choices = field?.querySelectorAll('input')
  const chosen = [...(choices ?? [])].find((choice) => choice.checked) ?? choices?.[0]
  ;(chosen ?? field)?.focus()
}
