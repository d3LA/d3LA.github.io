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
      {systems.map(({ path, short, phone }) => (
        <NavLink key={path} to={path} aria-label={short}>
          <span className={phone && 'wide-only'}>{short}</span>
          {phone && <span className="phone-only">{phone}</span>}
        </NavLink>
      ))}
    </nav>
  )
}
