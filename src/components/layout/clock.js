// Keep the minute display aligned to wall time, including after a background tab resumes.
export function watchMinute(onTick, page = document, clock = window) {
  let timer
  function update() {
    clock.clearTimeout(timer)
    if (page.hidden) return
    const now = new Date(clock.Date.now())
    onTick(now)
    timer = clock.setTimeout(update, 60000 - now.getTime() % 60000)
  }
  page.addEventListener('visibilitychange', update)
  update()
  return () => {
    clock.clearTimeout(timer)
    page.removeEventListener('visibilitychange', update)
  }
}
