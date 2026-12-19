import { Badge } from '@/components/ui/badge'

export function StatusBadge({ status }: { status: string }) {
  const normalized = status.toLowerCase()
  const tone =
    normalized === 'done' || normalized === 'completed' || normalized === 'active'
      ? 'success'
      : normalized === 'in_progress' || normalized === 'scheduled'
        ? 'accent'
        : normalized === 'cancelled' || normalized === 'blocked'
          ? 'danger'
          : 'neutral'
  return <Badge tone={tone}>{status.replaceAll('_', ' ')}</Badge>
}
