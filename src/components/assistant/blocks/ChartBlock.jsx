import {
  ResponsiveContainer, LineChart, Line, BarChart, Bar, AreaChart, Area,
  PieChart, Pie, XAxis, YAxis, CartesianGrid, Tooltip,
} from 'recharts'

export default function ChartBlock({ block }) {
  const { chartType, title, data, xKey, yKeys } = block
  return (
    <div>
      <p className="text-xs text-mut mb-2">{title}</p>
      <div className="h-[220px]">
        <ResponsiveContainer width="100%" height="100%">
          {chartType === 'line' ? (
            <LineChart data={data}>
              <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" />
              <XAxis dataKey={xKey} tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip />
              {yKeys.map((k) => <Line key={k} type="monotone" dataKey={k} stroke="var(--acc)" />)}
            </LineChart>
          ) : chartType === 'area' ? (
            <AreaChart data={data}>
              <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" />
              <XAxis dataKey={xKey} tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip />
              {yKeys.map((k) => <Area key={k} type="monotone" dataKey={k} stroke="var(--acc)" fill="var(--acc-soft)" />)}
            </AreaChart>
          ) : chartType === 'pie' ? (
            <PieChart>
              <Tooltip />
              <Pie data={data} dataKey={yKeys[0]} nameKey={xKey} outerRadius={80} fill="var(--acc)" />
            </PieChart>
          ) : (
            <BarChart data={data}>
              <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" />
              <XAxis dataKey={xKey} tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip />
              {yKeys.map((k) => <Bar key={k} dataKey={k} fill="var(--acc)" />)}
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  )
}
