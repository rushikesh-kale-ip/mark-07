import React from 'react'
import Loader from '../common/Loader'

export default function Launch({loading}) {
  return <div className="launch" aria-hidden={!loading}>
    <Loader label="Loading MARK 07"/>
  </div>
}
