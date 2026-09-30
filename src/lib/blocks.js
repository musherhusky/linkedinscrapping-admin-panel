export const BLOCK_TYPES = ['text', 'kpi', 'chart', 'table']

export function isValidBlock(block) {
  if (!block || typeof block !== 'object') return false
  if (!BLOCK_TYPES.includes(block.type)) return false
  switch (block.type) {
    case 'text':
      return typeof block.content === 'string'
    case 'kpi':
      return typeof block.label === 'string' && (typeof block.value === 'number' || typeof block.value === 'string')
    case 'chart':
      return ['line', 'area', 'bar', 'pie'].includes(block.chartType)
        && typeof block.title === 'string' && Array.isArray(block.data)
        && typeof block.xKey === 'string' && Array.isArray(block.yKeys)
    case 'table':
      return Array.isArray(block.columns) && Array.isArray(block.rows)
    default:
      return false
  }
}
