import { useMemo } from 'react'
import { PrismLight as SyntaxHighlighter } from 'react-syntax-highlighter'
import json from 'react-syntax-highlighter/dist/esm/languages/prism/json'
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism'

SyntaxHighlighter.registerLanguage('json', json)

export function JsonView({ value }: { value: unknown }) {
  const formatted = useMemo(() => JSON.stringify(value ?? {}, null, 2), [value])
  return (
    <SyntaxHighlighter
      language="json"
      style={oneDark}
      customStyle={{
        margin: 0,
        maxHeight: 420,
        overflow: 'auto',
        border: '1px solid var(--border)',
        borderRadius: 10,
        background: 'var(--surface-raised)',
        fontSize: 11,
        lineHeight: 1.55,
      }}
      wrapLongLines
    >
      {formatted}
    </SyntaxHighlighter>
  )
}
