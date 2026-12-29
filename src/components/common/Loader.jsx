import React from 'react'

export default function Loader({label='Loading from Salesforce',compact=false}) {
  return <div className={'m07-loading'+(compact?' m07-loading-compact':'')} role="status" aria-label={label}>
    <span className="m07-loader-dots" aria-hidden="true"><i/><i/><i/><i/></span>
    <span className="m07-loading-label" aria-hidden="true">{label}</span>
  </div>
}
