import { lazy, Suspense, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Activity,
  BarChart3,
  BookOpen,
  Bot,
  Command,
  LayoutDashboard,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Users,
  X,
  CalendarDays,
  Wrench,
  RotateCcw,
} from 'lucide-react'
import { toast } from 'sonner'
import { callerKey } from '@/context/contexts'
import { useActivity, useIdentity, useTheme } from '@/context/hooks'
import { apiRequestUrl, resetDemo } from '@/services/api'
import { ApiError } from '@/types/api'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'

const navigation = [
  {
    label: 'WORKSPACE',
    links: [
      { to: '/', label: 'Overview', icon: LayoutDashboard },
      { to: '/assistant', label: 'Assistant Workspace', icon: Bot },
      { to: '/students', label: 'Student Directory', icon: Users },
      { to: '/roadmaps', label: 'Learning Roadmaps', icon: BookOpen },
      { to: '/sessions', label: 'Session Management', icon: CalendarDays },
      { to: '/analytics', label: 'Progress Analytics', icon: BarChart3 },
      { to: '/knowledge', label: 'Knowledge Base', icon: Search },
    ],
  },
  {
    label: 'DEVELOPER',
    links: [
      { to: '/playground', label: 'Tool Playground', icon: Wrench },
      { to: '/security', label: 'Security & Permissions', icon: ShieldCheck },
      { to: '/history', label: 'Action History', icon: Activity },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
]

const routeTitles: Record<string, string> = Object.fromEntries(
  navigation.flatMap((group) => group.links.map((item) => [item.to, item.label])),
)

const PageTransition = lazy(() => import('@/components/page-transition').then((module) => ({ default: module.PageTransition })))

export function AppShell() {
  const { config, caller, isLoading, error, selectCaller, refreshConfig } = useIdentity()
  const { clearActivity } = useActivity()
  const { theme, setTheme } = useTheme()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const queryClient = useQueryClient()
  const location = useLocation()
  const resetEnabled = import.meta.env.VITE_ENABLE_RESET === 'true' && config?.reset_enabled === true
  const resetMutation = useMutation({
    mutationFn: resetDemo,
    onSuccess: async () => {
      await queryClient.invalidateQueries()
      clearActivity()
      setResetOpen(false)
      toast.success('Development data reset', {
        description: 'The backend restored its in-memory state and cleared its action log.',
      })
    },
    onError: (resetError) => {
      toast.error('Reset rejected', {
        description: resetError instanceof Error ? resetError.message : 'The API rejected reset.',
      })
    },
  })

  const activeTitle = routeTitles[location.pathname] ?? 'Overview'

  return (
    <div className="app-shell">
      {mobileOpen && (
        <button
          aria-label="Close navigation"
          className="sidebar-overlay visible"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside className={`sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-mark"><Command size={18} /></div>
          <div className="brand-copy">
            <div className="brand-name">SecureAgent</div>
            <div className="brand-caption">Tool layer console</div>
          </div>
          <button
            className="icon-button ml-auto hidden md:inline-grid"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => setCollapsed((value) => !value)}
          >
            {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
          </button>
          <button
            className="icon-button ml-auto md:hidden"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          >
            <X size={16} />
          </button>
        </div>
        <nav className="sidebar-nav" aria-label="Main navigation">
          {navigation.map((group) => (
            <div key={group.label}>
              <div className="nav-label">{group.label}</div>
              {group.links.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === '/'}
                  className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                  onClick={() => setMobileOpen(false)}
                  title={collapsed ? label : undefined}
                >
                  <Icon size={16} aria-hidden="true" />
                  <span className="nav-text">{label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-footer">
          <span className="status-dot" aria-hidden="true" />
          <div className="sidebar-footer-copy">
            <div className="small font-semibold">Local demo</div>
            <div className="small subtle">{error ? 'Disconnected' : caller ? 'API connected' : 'Connecting'}</div>
          </div>
          {!collapsed && <Badge className="ml-auto" tone="accent">DEV</Badge>}
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="row min-w-0">
            <Button
              variant="ghost"
              size="icon"
              className="mobile-menu"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={17} />
            </Button>
            <span className="topbar-desktop-title truncate text-xs font-semibold">{activeTitle}</span>
            <div className="hidden h-5 w-px bg-[var(--border)] sm:block" />
            <Badge className="topbar-demo-badge" tone="warning">
              <span className="desktop-only">Demo identity · not authentication</span>
              <span className="mobile-only">Demo · not auth</span>
            </Badge>
          </div>
          <div className="row">
            <label htmlFor="caller-selector" className="sr-only">Demo caller identity</label>
            <Select
              id="caller-selector"
              className="selection-select"
              value={caller ? callerKey(caller) : ''}
              disabled={!caller || Boolean(error)}
              onChange={(event) => selectCaller(event.target.value)}
              aria-label="Select demo caller identity"
            >
              {!caller && <option value="">{isLoading ? 'Loading identities…' : 'Identities unavailable'}</option>}
              {config?.callers.map((item) => (
                <option key={callerKey(item)} value={callerKey(item)}>
                  {item.display_name} · {item.role}
                </option>
              ))}
            </Select>
            {resetEnabled && (
              <Button
                variant="ghost"
                size="icon"
                aria-label="Reset development data"
                title="Reset development data"
                onClick={() => setResetOpen(true)}
              >
                <RotateCcw size={15} />
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </Button>
          </div>
        </header>

        <div className="page-content">
          {error && (
            <div className="auth-prompt mb-5" role="alert">
              <div className="row-between">
                <div>
                  <strong className="body-copy">Development API unavailable</strong>
                  <p className="small subtle mt-1">
                    <code>{apiRequestUrl('/demo-config')}</code> {error instanceof ApiError && error.status ? `(HTTP ${error.status})` : ''} {error.message}
                  </p>
                  <p className="small subtle mt-1">
                    Start FastAPI with <code>SECUREAGENT_DEVELOPMENT_MODE=1</code> on the Vite proxy target
                    (default port 8000). Retrying automatically.
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={refreshConfig}>Retry</Button>
              </div>
            </div>
          )}
          {isLoading && <div aria-live="polite" className="mb-5 text-xs subtle">Connecting to local API…</div>}
          {caller && !error && (
            <Suspense fallback={<div role="status">Loading workspace…</div>}>
              <PageTransition key={callerKey(caller) + location.pathname}>
                <Outlet />
              </PageTransition>
            </Suspense>
          )}
        </div>
      </main>

      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent>
          <DialogTitle>Reset local demo data?</DialogTitle>
          <DialogDescription>
            This resets in-memory changes and clears the backend action log. It does not notify anyone.
            The backend only enables this endpoint in explicitly opted-in development mode.
          </DialogDescription>
          <div className="row justify-end gap-2">
            <Button variant="outline" onClick={() => setResetOpen(false)}>Cancel</Button>
            <Button
              variant="destructive"
              disabled={resetMutation.isPending}
              onClick={() => resetMutation.mutate()}
            >
              <RotateCcw size={14} /> {resetMutation.isPending ? 'Resetting…' : 'Reset data'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
