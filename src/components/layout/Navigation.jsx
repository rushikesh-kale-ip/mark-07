import React from 'react'
import { NavLink } from 'react-router'
import { primaryNavigation } from '../../config/navigation'
import Icon from '../common/Icon'

// The same destinations appear in the sidebar, tablet header and mobile dock.
export default function Navigation() {
  return (
    <nav className="primary-nav" aria-label="Main navigation">
      {primaryNavigation.map(item => (
        <NavLink className="nav-item" to={item.to} key={item.to} end>
          <Icon name={item.icon} />{item.label}
        </NavLink>
      ))}
    </nav>
  )
}
