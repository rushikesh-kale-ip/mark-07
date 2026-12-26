import React, { useEffect, useState } from 'react'

function mobileOpening() {
  return window.matchMedia('(max-width: 840px), (pointer: coarse)').matches &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export default function Launch({ loading }) {
  // Allow one brief opening animation on mobile; never restart on tab focus.
  const [opening, setOpening] = useState(mobileOpening)
  useEffect(() => {
    if (!opening) return
    const timer = window.setTimeout(() => setOpening(false), 650)
    return () => window.clearTimeout(timer)
  }, [opening])

  return <div className="launch" role="status" aria-label="Loading MARK 07" aria-hidden={!(loading || opening)}>
    <span aria-hidden="true" />
    <div className="launch-wordmark" aria-hidden="true">MARK-07</div>
  </div>
}
