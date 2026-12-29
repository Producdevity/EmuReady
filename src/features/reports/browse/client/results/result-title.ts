export const RESULTS_ID = 'results'
export const RESULT_TITLE_ID = 'result-title'

/** After a press that takes its own button away. */
export function focusResultTitle() {
  document.getElementById(RESULT_TITLE_ID)?.focus({ preventScroll: true })
}

/** After a change of the page the list starts at the top, for the keyboard too. */
export function showResultTitle() {
  document.getElementById(RESULTS_ID)?.scrollIntoView({ behavior: 'instant', block: 'start' })
  focusResultTitle()
}
