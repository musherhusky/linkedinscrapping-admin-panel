import { isValidBlock } from '../../lib/blocks'
import TextBlock from './blocks/TextBlock'
import KpiBlock from './blocks/KpiBlock'
import ChartBlock from './blocks/ChartBlock'
import TableBlock from './blocks/TableBlock'

const COMPONENT_BY_TYPE = { text: TextBlock, kpi: KpiBlock, chart: ChartBlock, table: TableBlock }

export default function MessageRenderer({ blocks }) {
  return (
    <div className="space-y-3">
      {(blocks || []).filter(isValidBlock).map((block, i) => {
        const Component = COMPONENT_BY_TYPE[block.type]
        return <Component key={i} block={block} />
      })}
    </div>
  )
}
