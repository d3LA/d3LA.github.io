import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { profile } from '../data/profile'

const links = [
  { to: '/', label: 'About' },
  { to: '/projects', label: 'Projects' },
  { to: '/learn', label: 'Learn' },
  { to: '/notes', label: 'Notes' },
]

export function Layout() {
  const [open, setOpen] = useState(false)

  return (
    <>
      <a
        className="skip-link"
        href="#/"
        onClick={(event) => {
          event.preventDefault()
          document.getElementById('main')?.focus()
        }}
      >
        Skip to content
      </a>
      <header className="site-header">
        <div className="shell nav-row">
          <NavLink
            to="/"
            className="brand"
            aria-label={`${profile.name} ${profile.handle} home`}
            onClick={() => setOpen(false)}
          >
            <span className="brand-mark">{profile.handle}</span>
          </NavLink>
          <button
            className="menu-btn"
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            Menu
          </button>
          <nav className={`nav-links${open ? ' open' : ''}`} aria-label="Primary">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                className={({ isActive }) => (isActive ? 'active' : undefined)}
                onClick={() => setOpen(false)}
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main id="main" className="shell" tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="shell footer-row">
          <span>
            {profile.name} · {profile.handle} · Silicon to Tokens
          </span>
          <span>
            <a href={profile.github}>GitHub</a>
            {' · '}
            <a href={profile.x}>X</a>
            {' · '}
            <a href={profile.linkedin}>LinkedIn</a>
          </span>
        </div>
      </footer>
    </>
  )
}
