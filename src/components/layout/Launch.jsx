import React from 'react'

// Only show the web loader while authentication is actually being checked.
// Do not restart it on visibility changes or impose a minimum delay.
export default function Launch({ loading }) {
  return <div className="launch" role="status" aria-label="Loading MARK 07" aria-hidden={!loading}>
    <span aria-hidden="true" />
  </div>
}
