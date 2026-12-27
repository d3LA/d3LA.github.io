import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { profile } from '../data/profile'
import { useTheme } from '../hooks/useTheme'

const links = [
  { to: '/', label: 'About' },
  { to: '/projects', label: 'Projects' },
  { to: '/learn', label: 'Learn' },
  { to: '/notes', label: 'Notes' },
]

export function Layout() {
  const { theme, toggleTheme } = useTheme()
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
          <NavLink to="/" className="brand" onClick={() => setOpen(false)}>
            dela <span>{profile.handle}</span>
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
            <button
              className="theme-toggle"
              type="button"
              onClick={toggleTheme}
              aria-pressed={theme === 'light'}
            >
              {theme === 'dark' ? 'Light' : 'Dark'}
            </button>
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
          </span>
        </div>
      </footer>
    </>
  )
}
