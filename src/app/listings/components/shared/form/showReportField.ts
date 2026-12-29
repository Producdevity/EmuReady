export function showReportField(name: string) {
  const field = document.getElementById(name)
  const choices = field?.querySelectorAll('input')
  const chosen = [...(choices ?? [])].find((choice) => choice.checked) ?? choices?.[0]
  ;(chosen ?? field)?.focus()
}
