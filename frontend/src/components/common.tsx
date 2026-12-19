import { AlertCircle, LoaderCircle, RefreshCw } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <header className="page-heading">
      <div>
        <h1 className="page-title">{title}</h1>
        <p className="page-subtitle">{description}</p>
      </div>
      {action}
    </header>
  )
}

export function LoadingState({ label = 'Loading data' }: { label?: string }) {
  return (
    <Card aria-live="polite">
      <CardContent>
        <div className="row">
          <LoaderCircle className="animate-spin text-indigo-300" size={16} aria-hidden="true" />
          <span className="body-copy subtle">{label}…</span>
        </div>
        <div className="stack" style={{ marginTop: 16 }}>
          <div className="skeleton" />
          <div className="skeleton" style={{ width: '76%' }} />
        </div>
      </CardContent>
    </Card>
  )
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string
  onRetry?: () => void
}) {
  return (
    <Card role="alert">
      <CardContent>
        <div className="row">
          <AlertCircle size={17} className="text-rose-300" aria-hidden="true" />
          <strong className="body-copy">Request failed</strong>
        </div>
        <p className="body-copy subtle" style={{ margin: '9px 0 14px' }}>
          {message}
        </p>
        {onRetry && (
          <Button variant="outline" size="sm" onClick={onRetry}>
            <RefreshCw size={13} /> Try again
          </Button>
        )}
      </CardContent>
    </Card>
  )
}

export function EmptyState({
  title,
  description,
  icon,
}: {
  title: string
  description: string
  icon?: ReactNode
}) {
  return (
    <div className="empty-state">
      <div>
        {icon && <div style={{ marginBottom: 10 }}>{icon}</div>}
        <strong className="body-copy" style={{ color: 'var(--text)' }}>
          {title}
        </strong>
        <p className="small" style={{ marginTop: 6 }}>
          {description}
        </p>
      </div>
    </div>
  )
}

export function SectionTitle({
  title,
  subtitle,
}: {
  title: string
  subtitle?: string
}) {
  return (
    <CardHeader>
      <div>
        <h2 className="m-0 text-sm font-semibold">{title}</h2>
        {subtitle && <p className="small subtle" style={{ marginTop: 5 }}>{subtitle}</p>}
      </div>
    </CardHeader>
  )
}
