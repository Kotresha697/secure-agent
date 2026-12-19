import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/components/app-shell'

const AnalyticsPage = lazy(() => import('@/pages/analytics').then((module) => ({ default: module.AnalyticsPage })))
const AssistantPage = lazy(() => import('@/pages/assistant').then((module) => ({ default: module.AssistantPage })))
const HistoryPage = lazy(() => import('@/pages/history').then((module) => ({ default: module.HistoryPage })))
const KnowledgePage = lazy(() => import('@/pages/knowledge').then((module) => ({ default: module.KnowledgePage })))
const OverviewPage = lazy(() => import('@/pages/overview').then((module) => ({ default: module.OverviewPage })))
const PlaygroundPage = lazy(() => import('@/pages/playground').then((module) => ({ default: module.PlaygroundPage })))
const RoadmapsPage = lazy(() => import('@/pages/roadmaps').then((module) => ({ default: module.RoadmapsPage })))
const SecurityPage = lazy(() => import('@/pages/security').then((module) => ({ default: module.SecurityPage })))
const SessionsPage = lazy(() => import('@/pages/sessions').then((module) => ({ default: module.SessionsPage })))
const SettingsPage = lazy(() => import('@/pages/settings').then((module) => ({ default: module.SettingsPage })))
const StudentsPage = lazy(() => import('@/pages/students').then((module) => ({ default: module.StudentsPage })))

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<Suspense fallback={<PageLoader />}><OverviewPage /></Suspense>} />
          <Route path="assistant" element={<Suspense fallback={<PageLoader />}><AssistantPage /></Suspense>} />
          <Route path="students" element={<Suspense fallback={<PageLoader />}><StudentsPage /></Suspense>} />
          <Route path="roadmaps" element={<Suspense fallback={<PageLoader />}><RoadmapsPage /></Suspense>} />
          <Route path="sessions" element={<Suspense fallback={<PageLoader />}><SessionsPage /></Suspense>} />
          <Route path="analytics" element={<Suspense fallback={<PageLoader />}><AnalyticsPage /></Suspense>} />
          <Route path="knowledge" element={<Suspense fallback={<PageLoader />}><KnowledgePage /></Suspense>} />
          <Route path="playground" element={<Suspense fallback={<PageLoader />}><PlaygroundPage /></Suspense>} />
          <Route path="security" element={<Suspense fallback={<PageLoader />}><SecurityPage /></Suspense>} />
          <Route path="history" element={<Suspense fallback={<PageLoader />}><HistoryPage /></Suspense>} />
          <Route path="settings" element={<Suspense fallback={<PageLoader />}><SettingsPage /></Suspense>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

function PageLoader() {
  return <div aria-live="polite" className="panel p-5 text-xs text-[var(--muted)]">Loading workspace…</div>
}
