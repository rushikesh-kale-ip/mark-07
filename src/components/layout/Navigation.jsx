import React from 'react'
import { NavLink,Link,useLocation } from 'react-router'
import { primaryNavigation } from '../../config/navigation'
import Icon from '../common/Icon'

// The same destinations appear in the sidebar, tablet header and mobile dock.
export default function Navigation() {
  const {pathname}=useLocation()
  const inConfiguration=['/tasks','/goals','/notes','/library','/skills','/time-log'].includes(pathname)
  return (
    <nav className="primary-nav" aria-label="Main navigation">
      {primaryNavigation.map(item => item.to==='/configuration'&&inConfiguration?<Link key={item.to} className="nav-item" to={item.to} aria-current="page"><Icon name={item.icon}/>{item.label}</Link>:(
        <NavLink className="nav-item" to={item.to} key={item.to} end>
          <Icon name={item.icon} />{item.label}
        </NavLink>
      ))}
    </nav>
  )
}
