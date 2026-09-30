// Defense in depth: even after isValidBlock's stricter table validation
// (src/lib/blocks.js), a cell value that's somehow an object/array must
// never be rendered directly as a React child — that throws "Objects are
// not valid as a React child" with no error boundary between here and the
// globally-mounted AssistantWidget, crashing the entire dashboard.
function renderCell(value) {
  if (value !== null && typeof value === 'object') return JSON.stringify(value)
  return value
}

export default function TableBlock({ block }) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr>{block.columns.map((c) => <th key={c.key} className="text-left text-xs text-mut font-medium pb-2">{c.label}</th>)}</tr>
      </thead>
      <tbody>
        {block.rows.map((row, i) => (
          <tr key={i} className="border-t border-line">
            {block.columns.map((c) => <td key={c.key} className="py-2 text-ink2">{renderCell(row[c.key])}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
