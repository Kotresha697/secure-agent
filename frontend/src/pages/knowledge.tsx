import { useState } from 'react'
import { Search, Sparkles, BookOpenCheck } from 'lucide-react'
import { useToolExecution } from '@/hooks/use-tool'
import type { FaqData } from '@/types/data'
import { PageHeader, EmptyState } from '@/components/common'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ApiError } from '@/types/api'

const suggestedQueries = [
  'How do I reschedule a session?',
  'How long is a mentor session?',
  'What happens if a student misses a session?',
]

export function KnowledgePage() {
  const [query, setQuery] = useState('')
  const [submittedQuery, setSubmittedQuery] = useState('')
  const [history, setHistory] = useState<string[]>([])
  const [result, setResult] = useState<FaqData | null>(null)
  const [failure, setFailure] = useState<Error | null>(null)
  const execution = useToolExecution<FaqData>()

  const searchFaq = async (value: string) => {
    const normalized = value.trim()
    if (!normalized) {
      setFailure(new Error('Enter a policy or programme question to search.'))
      return
    }
    setSubmittedQuery(normalized)
    setQuery(normalized)
    setHistory((previous) => [normalized, ...previous.filter((item) => item !== normalized)].slice(0, 8))
    setFailure(null)
    setResult(null)
    try {
      const response = await execution.mutateAsync({
        tool: 'search_faqs',
        args: { query: normalized },
      })
      setResult(response.data)
    } catch (error) {
      setFailure(error instanceof Error ? error : new Error('FAQ search failed.'))
    }
  }

  const results = result?.results ?? []

  return (
    <div>
      <PageHeader
        title="Knowledge Base"
        description="Search policy facts through search_faqs. FAQ records are never loaded directly into this browser."
        action={<Badge tone="accent">Backend FAQ retrieval</Badge>}
      />
      <Card className="mb-4">
        <CardContent>
          <form
            className="row"
            onSubmit={(event) => {
              event.preventDefault()
              void searchFaq(query)
            }}
          >
            <div className="relative flex-1">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" aria-hidden="true" />
              <Input
                className="h-11 pl-10"
                aria-label="Search FAQ policies"
                placeholder="Ask a policy question…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
            <Button type="submit" disabled={execution.isPending}>
              <Search size={14} /> {execution.isPending ? 'Searching…' : 'Search FAQs'}
            </Button>
          </form>
          <div className="row wrap mt-3">
            <span className="small subtle">Try:</span>
            {suggestedQueries.map((suggestion) => (
              <Button key={suggestion} variant="ghost" size="sm" disabled={execution.isPending} onClick={() => void searchFaq(suggestion)}>
                <Sparkles size={12} /> {suggestion}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {history.length > 0 && (
        <Card className="mb-4">
          <CardHeader>
            <div>
              <h2 className="m-0 text-sm font-semibold">Recent searches</h2>
              <p className="small subtle mt-1">Stored in this page session only.</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setHistory([])}>Clear</Button>
          </CardHeader>
          <CardContent className="row wrap">
            {history.map((item) => (
              <Button key={item} variant="outline" size="sm" disabled={execution.isPending} onClick={() => void searchFaq(item)}>{item}</Button>
            ))}
          </CardContent>
        </Card>
      )}

      {failure ? (
        <Card role="alert">
          <CardContent>
            <div className="row">
              <span className="text-rose-300">Search not completed</span>
              {failure instanceof ApiError && failure.code && <Badge tone="danger">{failure.code}</Badge>}
            </div>
            <p className="body-copy subtle mt-2">{failure.message}</p>
            <p className="small subtle mt-2">
              Unsupported questions and role-restricted FAQs are reported by the backend; no fallback answer is generated.
            </p>
          </CardContent>
        </Card>
      ) : submittedQuery && !execution.isPending && results.length === 0 ? (
        <Card><EmptyState title="No FAQ result" description="The API returned no supported FAQ answer for this query." /></Card>
      ) : results.length > 0 ? (
        <div className="stack">
          <div className="row-between">
            <div>
              <h2 className="m-0 text-sm font-semibold">Search results</h2>
              <p className="small subtle mt-1">For “{submittedQuery}”</p>
            </div>
            <Badge tone="success">{results.length} returned</Badge>
          </div>
          {results.map((faq) => (
            <Card key={faq.faq_id}>
              <CardHeader>
                <div className="row">
                  <span className="grid h-8 w-8 place-items-center rounded-lg bg-cyan-500/10 text-cyan-300"><BookOpenCheck size={15} /></span>
                  <div>
                    <h3 className="m-0 text-sm font-semibold">{faq.question}</h3>
                    <p className="small subtle mt-1">{faq.faq_id} · Updated {faq.updated_at}</p>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <p className="body-copy whitespace-pre-wrap">{faq.answer}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <EmptyState title="Search the supported policies" description="Results come only from the caller-authorized search_faqs tool." />
        </Card>
      )}
    </div>
  )
}
