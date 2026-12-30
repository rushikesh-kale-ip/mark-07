import React from 'react'

export default function Launch({loading}) {
  return <div className="launch" aria-hidden={!loading} role="status" aria-label="Loading MARK 07">
    <div className="m07-loading"><div className="eclipse-art m07-launch-logo" aria-hidden="true"/><span className="m07-loading-label">Loading MARK 07</span></div>
  </div>
}
