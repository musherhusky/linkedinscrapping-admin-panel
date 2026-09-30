import KpiCard from '../../ds/KpiCard'

export default function KpiBlock({ block }) {
  const value = block.format === 'percent' ? `${block.value}%` : block.value
  return <KpiCard label={block.label} value={value} trend={block.delta} />
}
