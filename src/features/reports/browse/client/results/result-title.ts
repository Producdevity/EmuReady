export const RESULTS_ID = 'results'
export const RESULT_TITLE_ID = 'result-title'

/** After a change of the page the list starts at the top, for the keyboard too. */
export function showResultTitle() {
  document.getElementById(RESULTS_ID)?.scrollIntoView({ behavior: 'instant', block: 'start' })
  document.getElementById(RESULT_TITLE_ID)?.focus({ preventScroll: true })
}
