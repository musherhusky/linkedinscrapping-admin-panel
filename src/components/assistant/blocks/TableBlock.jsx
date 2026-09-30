export default function TableBlock({ block }) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr>{block.columns.map((c) => <th key={c.key} className="text-left text-xs text-mut font-medium pb-2">{c.label}</th>)}</tr>
      </thead>
      <tbody>
        {block.rows.map((row, i) => (
          <tr key={i} className="border-t border-line">
            {block.columns.map((c) => <td key={c.key} className="py-2 text-ink2">{row[c.key]}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
