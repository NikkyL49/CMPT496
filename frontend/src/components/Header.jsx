import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { sessionStore } from '../data/session'
import { savedStore } from '../data/saved'
import { logout } from '../data/auth'
import { useStore } from '../utils/store'
import { canAccess, effectiveRole } from '../data/access'
import { textSizeStore } from '../data/textSize'
import logoMark from '../assets/logo-mark.png'
import './Header.css'

const COMPACT_WIDTH = 860 // phones and small tablets always get the ☰ menu

const navLinks = [
  { label: 'Search', path: '/search' },
  { label: 'Discovery', path: '/discovery' },
  { label: 'Compare', path: '/compare' },
  { label: 'Interaction check', path: '/interactions' },
  { label: 'Saved', path: '/saved' },
  { label: 'Analysis', path: '/analysis' }, // researchers only
  { label: 'Inconsistency', path: '/inconsistency' }, // researchers only
]

function Header({ currentPath = '/' }) {
  const session = useStore(sessionStore)
  const { user } = session
  const role = effectiveRole(session)
  // Only show the pages this role can open (rules in data/access.js)
  const links = navLinks.filter(({ path }) => canAccess(path, role))
  const savedCount = useStore(savedStore).length
  const textSize = useStore(textSizeStore)

  // Compact = the links and account sit behind a ☰ button. Always on phones
  // (860px and narrower), and on any wider screen where the full bar doesn't
  // fit (e.g. a small laptop with large text).
  const [compact, setCompact] = useState(() => window.innerWidth <= COMPACT_WIDTH)
  const [menuOpen, setMenuOpen] = useState(false)
  const headerRef = useRef(null)
  const buttonRef = useRef(null)
  const fullWidthRef = useRef(0) // width the full bar needed when it last overflowed

  // Before paint: switch to compact if the full bar overflows. Re-checked when
  // the links or text size change (they change how wide the bar is).
  useLayoutEffect(() => {
    // remeasure: the links or text size changed, so try the full bar again
    // (the effect below switches back to compact if it overflows)
    function check(remeasure = false) {
      const header = headerRef.current
      if (!header) return
      setCompact((wasCompact) => {
        if (window.innerWidth <= COMPACT_WIDTH) return true
        if (remeasure && wasCompact) return false // show the full bar; the next effect measures it
        if (wasCompact) return window.innerWidth < fullWidthRef.current // stay until there's room again
        if (header.scrollWidth > header.clientWidth) {
          fullWidthRef.current = header.scrollWidth + (window.innerWidth - header.clientWidth)
          return true
        }
        return false
      })
    }
    const onResize = () => check()
    check(true)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [links.length, user, textSize])

  // A compact check that just switched to the full bar: measure it once more
  useLayoutEffect(() => {
    const header = headerRef.current
    if (!compact && header && header.scrollWidth > header.clientWidth) {
      fullWidthRef.current = header.scrollWidth + (window.innerWidth - header.clientWidth)
      setCompact(true)
    }
  }, [compact])

  if (!compact && menuOpen) setMenuOpen(false)

  // Close the menu when the page changes
  const [menuPath, setMenuPath] = useState(currentPath)
  if (menuPath !== currentPath) {
    setMenuPath(currentPath)
    setMenuOpen(false)
  }

  // ...and on Escape or a tap outside the header
  useEffect(() => {
    if (!menuOpen) return
    function onKey(e) {
      if (e.key === 'Escape') {
        setMenuOpen(false)
        buttonRef.current?.focus()
      }
    }
    function onPointer(e) {
      if (!headerRef.current?.contains(e.target)) setMenuOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [menuOpen])

  function handleLogout() {
    setMenuOpen(false)
    logout()
    window.location.hash = '#/'
  }

  return (
    <header className={`site-header${compact ? ' is-compact' : ''}`} ref={headerRef}>
      <a href="#/" className="brand">
        <img src={logoMark} alt="" className="brand-mark" width="40" height="40" />
        MonoByte
      </a>

      <button
        ref={buttonRef}
        type="button"
        className="menu-button"
        aria-expanded={menuOpen}
        aria-controls="site-menu"
        onClick={() => setMenuOpen((o) => !o)}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
          {menuOpen ? (
            <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          ) : (
            <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          )}
        </svg>
        <span>{menuOpen ? 'Close' : 'Menu'}</span>
        {!menuOpen && savedCount > 0 && <span className="menu-dot" aria-hidden="true" />}
      </button>

      <div id="site-menu" className={`header-menu${menuOpen ? ' is-open' : ''}`}>
        <nav className="site-nav" aria-label="Main">
          {links.map(({ label, path }) => {
            const active = currentPath === path || currentPath.startsWith(`${path}/`)
            return (
              <a
                key={label}
                href={`#${path}`}
                className={active ? 'active' : undefined}
                aria-current={active ? 'page' : undefined}
              >
                {label}
                {path === '/saved' && savedCount > 0 && (
                  <span className="nav-count" aria-label={`${savedCount} saved`}>
                    {savedCount}
                  </span>
                )}
              </a>
            )
          })}
        </nav>

        <div className="header-actions">
          {/* The role is fixed to the account (picked at sign up), so it's shown, not chosen */}
          <span
            className="role-select role-fixed"
            title={user ? 'Your account role, picked when you signed up' : 'Log in to use your account role'}
          >
            <span>Role:</span> {role}
          </span>
          {user ? (
            <>
              <a
                href="#/settings"
                className="login-link"
                aria-current={currentPath === '/settings' ? 'page' : undefined}
                title="Account settings"
              >
                {user.name.split(' ')[0]}
              </a>
              <button type="button" className="logout-button" onClick={handleLogout}>
                Log out
              </button>
            </>
          ) : (
            <a
              href="#/login"
              className="login-link"
              aria-current={currentPath === '/login' ? 'page' : undefined}
            >
              Log in
            </a>
          )}
        </div>
      </div>
    </header>
  )
}

export default Header
