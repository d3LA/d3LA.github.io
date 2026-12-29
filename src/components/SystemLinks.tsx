import { NavLink } from 'react-router-dom'
import { systems } from '../data/systems'
import './SystemLinks.css'

/** The way from one 3D model to the next larger or smaller one. */
export function SystemLinks() {
  return (
    <nav className="system-links" aria-label="3D models by size">
      <NavLink to="/systems" end aria-label="All systems">
        All<span className="wide-only"> systems</span>
      </NavLink>
      {systems.map(({ path, short }) => (
        <NavLink key={path} to={path}>
          {short}
        </NavLink>
      ))}
    </nav>
  )
}
