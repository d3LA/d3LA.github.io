import { NavLink, Outlet } from 'react-router-dom'
import { profile } from '../data/profile'
import { useTheme } from '../hooks/useTheme'
import { ScrollManager } from './ScrollManager'
import { ThemeControl } from './ThemeControl'

const links = [
  { to: '/', label: 'About', shortLabel: 'About' },
  { to: '/projects', label: 'Projects', shortLabel: 'Projects' },
  { to: '/learn', label: 'Learn', shortLabel: 'Learn' },
  { to: '/stack', label: 'Silicon → Tokens', shortLabel: 'Stack' },
  { to: '/notes', label: 'Notes', shortLabel: 'Notes' },
]

export function Layout() {
  const { preference, setPreference } = useTheme()

  return (
    <>
      <ScrollManager />
      <a
        className="skip-link"
        href="#main"
        onClick={(event) => {
          event.preventDefault()
          document.getElementById('main')?.focus()
        }}
      >
        Skip to content
      </a>
      <header className="site-header">
        <div className="shell nav-row">
          <div className="nav-brand-row">
            <NavLink
              to="/"
              className="brand"
              aria-label={`${profile.name} home`}
            >
              <span className="brand-mark">{profile.handle}</span>
            </NavLink>
            <ThemeControl value={preference} onChange={setPreference} />
          </div>
          <nav className="nav-tabs" aria-label="Primary">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                className={({ isActive }) => (isActive ? 'active' : undefined)}
              >
                <span className="nav-label-full">{link.label}</span>
                <span className="nav-label-short">{link.shortLabel}</span>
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
            {profile.name} · Silicon to Tokens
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
