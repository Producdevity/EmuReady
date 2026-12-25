export const RESULT_TITLE_ID = 'result-title'

/** After a change of the page the list starts at the top, for the keyboard too. */
export function showResultTitle() {
  window.scrollTo({ top: 0 })
  document.getElementById(RESULT_TITLE_ID)?.focus({ preventScroll: true })
}
