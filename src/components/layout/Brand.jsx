import React from 'react'
import { Link } from 'react-router'

export function Wordmark() {
  return <>
      <svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
        <defs>
          <linearGradient id="mark-blue" x2=".8" y2="1">
            <stop stopColor="#1ee3fe" />
            <stop offset=".6" stopColor="#1b7bff" />
            <stop offset="1" stopColor="#7544fb" />
          </linearGradient>
        </defs>
        <path d="M4 31 15 8 20 21 30 8 36 31" stroke="url(#mark-blue)" fill="none"
          strokeWidth="6.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      MARK 07
  </>
}

export default function Brand() {
  return (
    <Link to="/dashboard" aria-label="MARK 07 home" className="brand wordmark">
      <Wordmark />
    </Link>
  )
}
