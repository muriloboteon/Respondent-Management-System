/**
 * Prototype-only: the page as a usability test participant gets it (?test=1). It leaves out Prototype
 * states and saved views (a shared view would answer a task for them), starts with no filters, and
 * neither reads nor changes the views and setup saved in this browser. Reloading starts over.
 */
export const TEST_MODE = new URLSearchParams(window.location.search).get('test') === '1'
