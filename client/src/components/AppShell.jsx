import { useState } from 'react'
import {
  BriefcaseBusiness,
  LayoutDashboard,
  LogOut,
  Menu,
  UsersRound,
  X,
  Workflow,
} from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '../auth/useAuth.js'
import { getApiError } from '../api/http.js'

const navigation = [
  { label: 'Overview', to: '/', icon: LayoutDashboard, end: true },
  { label: 'Candidates', to: '/candidates', icon: UsersRound },
  { label: 'Jobs', to: '/jobs', icon: BriefcaseBusiness },
  { label: 'Applications', to: '/applications', icon: Workflow },
]

function initials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'R'
}

export default function AppShell() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)

  async function handleSignOut() {
    setSigningOut(true)
    try {
      await signOut()
      toast.success('You’ve been signed out.')
      navigate('/login', { replace: true })
    } catch (error) {
      toast.error(getApiError(error).message)
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <div className="app-shell">
      {sidebarOpen && (
        <button
          className="sidebar-backdrop"
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <aside className={`app-sidebar${sidebarOpen ? ' is-open' : ''}`} aria-label="Main navigation">
        <NavLink className="brand-lockup" to="/" aria-label="RecruitFlow home">
          <span className="brand-mark"><Workflow size={21} aria-hidden="true" /></span>
          <span className="brand-copy">
            <strong>RecruitFlow</strong>
            <small>Talent operations</small>
          </span>
        </NavLink>
        <div className="sidebar-label">WORKSPACE</div>
        <nav className="sidebar-nav">
          {navigation.map(({ label, to, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
              aria-label={label}
            >
              <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="sidebar-tip">
            <span className="tip-dot" />
            <div><strong>Recruiting, in sync</strong><small>Your workspace is ready</small></div>
          </div>
          <div className="sidebar-account">
            <span className="avatar">{initials(user?.name)}</span>
            <span className="account-copy">
              <strong>{user?.name || 'Recruiter'}</strong>
              <small>{user?.email}</small>
            </span>
            <button
              className="icon-button logout-button"
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={17} aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>
      <div className="app-main">
        <header className="topbar">
          <button
            className="icon-button mobile-menu-button"
            type="button"
            aria-label={sidebarOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen((open) => !open)}
          >
            {sidebarOpen ? <X size={21} aria-hidden="true" /> : <Menu size={21} aria-hidden="true" />}
          </button>
          <div className="topbar-context">
            <span className="topbar-eyebrow">RecruitFlow workspace</span>
            <span className="topbar-title">Talent acquisition</span>
          </div>
          <div className="topbar-user">
            <span className="topbar-greeting">Welcome back, <strong>{user?.name?.split(' ')[0] || 'Recruiter'}</strong></span>
            <span className="avatar topbar-avatar" aria-hidden="true">{initials(user?.name)}</span>
          </div>
        </header>
        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
