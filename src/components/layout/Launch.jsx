import React, { useEffect, useState } from 'react'

const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
const motionAllowed = () => !matchMedia('(prefers-reduced-motion: reduce)').matches

export default function Launch({ loading }) {
  const [opening, setOpening] = useState(() =>
    motionAllowed() && (installed() || matchMedia('(max-width: 840px), (pointer: coarse)').matches))

  useEffect(() => {
    if (!opening) return
    // Start at the first painted frame and let the session check run concurrently.
    let timer
    const frame = requestAnimationFrame(() => {
      timer = setTimeout(() => setOpening(false), 650)
    })
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
    }
  }, [opening])

  useEffect(() => {
    if (!installed()) return
    function resume() {
      if (document.hidden || !motionAllowed() || document.querySelector('[data-motion="reduce"]')) return
      setOpening(true)
    }
    document.addEventListener('visibilitychange', resume)
    return () => document.removeEventListener('visibilitychange', resume)
  }, [])

  const visible = loading || opening
  return <div className="launch" role="status" aria-label="Loading MARK 07" aria-hidden={!visible}>
    <span aria-hidden="true" />
  </div>
}
