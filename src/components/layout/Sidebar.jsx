import React from 'react'
import Brand from './Brand'
import Navigation from './Navigation'

export default function Sidebar({ phase }) {
  return (
    <aside className="app-sidebar">
      <Brand />
      <div className="eyebrow workspace-label">Workspace</div>
      <Navigation />
      <div className="sidebar-footer">
        <div className="phase">
          {phase?.key ? <><small>Current phase</small><p>{phase.name}</p><small>Since {phase.startDate}</small></> : <>
            <small>Phase of Life</small>
            <p>No phase data yet</p>
          </>}
        </div>

      </div>
    </aside>
  )
}
