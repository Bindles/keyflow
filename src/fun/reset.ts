/** Keep internal game transitions from inheriting the previous scroll position. */
export function resetFunScroll() {
  window.scrollTo(0, 0)
  const main = document.querySelector('main')
  if (main instanceof HTMLElement) main.focus({ preventScroll: true })
}
