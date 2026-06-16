import { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ResponsiveContainer, BarChart, Bar, LineChart, Line,
  XAxis, YAxis, Tooltip, CartesianGrid,
} from 'recharts';

// ── Escenarios de demo (datos reales del usuario demo, precalculados) ──────────
// Cada pregunta lleva su resumen, KPIs y serie para la gráfica. En la versión
// final de producto, `ask()` ejecutaría la consulta real contra Supabase.
const SCENARIOS = {
  q1: {
    q: '¿Qué autores publicaron más esta semana?',
    summary:
      'Tu cartera generó 217 posts esta semana, un 21% menos que la previa (275). Marc Vidal lidera con claridad: 27 publicaciones, el 12% de toda la actividad monitorizada.',
    kpis: [
      { label: 'Posts (7 días)', value: '217', cls: 'text-acc-deep' },
      { label: 'vs. semana previa', value: '−21%', cls: 'text-bad' },
      { label: 'Autor top', value: 'Marc Vidal', cls: 'text-ink' },
    ],
    chart: 'barh',
    legend: 'Posts por autor',
    color: 'var(--acc)',
    data: [
      { label: 'Marc Vidal', value: 27 },
      { label: 'Enrique Dans', value: 14 },
      { label: 'Aleyda Solís', value: 14 },
      { label: 'Juan Merodio', value: 11 },
      { label: 'ACS Group', value: 8 },
      { label: 'SAVERGLASS', value: 8 },
    ],
  },
  q2: {
    q: '¿Cómo evolucionó la actividad estos 7 días?',
    summary:
      'Media de 22 posts al día, con picos de 29 entre semana (miércoles, jueves y lunes). La caída de fin de semana es marcada: 13 y 14 de junio bajan a 12 y 10 posts.',
    kpis: [
      { label: 'Media diaria', value: '22', cls: 'text-acc-deep' },
      { label: 'Día pico', value: '29 posts', cls: 'text-warn' },
      { label: 'Fin de semana', value: '↓ marcado', cls: 'text-ink' },
    ],
    chart: 'line',
    legend: 'Posts por día',
    color: 'var(--cy)',
    data: [
      { label: 'mar 9', value: 17 },
      { label: 'mié 10', value: 29 },
      { label: 'jue 11', value: 29 },
      { label: 'vie 12', value: 27 },
      { label: 'sáb 13', value: 12 },
      { label: 'dom 14', value: 10 },
      { label: 'lun 15', value: 29 },
    ],
  },
  q3: {
    q: '¿Qué contenido genera más engagement?',
    summary:
      'El formato imagen domina con 430 de engagement medio por post (281 posts), ~12× más que los artículos (35). El vídeo queda segundo con 238. Conclusión: el contenido visual rinde mucho mejor.',
    kpis: [
      { label: 'Formato top', value: 'Imagen', cls: 'text-acc-deep' },
      { label: 'Engagement medio', value: '430', cls: 'text-ink' },
      { label: 'vs. artículos', value: '12×', cls: 'text-good' },
    ],
    chart: 'barh',
    legend: 'Engagement medio por post',
    color: 'var(--acc-deep)',
    data: [
      { label: 'Imagen', value: 430 },
      { label: 'Vídeo', value: 238 },
      { label: 'Enlace', value: 143 },
      { label: 'Repost', value: 120 },
      { label: 'Documento', value: 107 },
      { label: 'Texto', value: 72 },
      { label: 'Artículo', value: 35 },
    ],
  },
};

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-panel border border-line rounded-lg shadow-sm px-3 py-2 text-xs">
      <p className="font-medium text-ink2 mb-0.5">{label}</p>
      <p style={{ color: payload[0].color }}>
        {new Intl.NumberFormat('es-ES').format(payload[0].value)}
      </p>
    </div>
  );
}

function ResultChart({ scenario }) {
  if (scenario.chart === 'line') {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={scenario.data} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
          <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="var(--line)" />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--mut)' }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 10, fill: 'var(--mut)' }} axisLine={false} tickLine={false} width={28} allowDecimals={false} />
          <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'var(--line2)' }} />
          <Line type="monotone" dataKey="value" name={scenario.legend} stroke={scenario.color}
            strokeWidth={2} dot={{ r: 3, fill: scenario.color }} activeDot={{ r: 5 }} />
        </LineChart>
      </ResponsiveContainer>
    );
  }
  // barras horizontales
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart layout="vertical" data={scenario.data} margin={{ top: 4, right: 16, left: 8, bottom: 0 }} barCategoryGap="28%">
        <CartesianGrid horizontal={false} strokeDasharray="3 3" stroke="var(--line)" />
        <XAxis type="number" tick={{ fontSize: 10, fill: 'var(--mut)' }} axisLine={false} tickLine={false} allowDecimals={false} />
        <YAxis type="category" dataKey="label" tick={{ fontSize: 11, fill: 'var(--ink2)' }} axisLine={false} tickLine={false} width={96} />
        <Tooltip content={<ChartTooltip />} cursor={{ fill: 'color-mix(in srgb, var(--acc) 8%, transparent)' }} />
        <Bar dataKey="value" name={scenario.legend} fill={scenario.color} radius={[0, 4, 4, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export default function AiAssistant() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [currentKey, setCurrentKey] = useState(null);
  const [typed, setTyped] = useState('');
  const [thinking, setThinking] = useState(false);
  const [result, setResult] = useState(null);
  const [hint, setHint] = useState('Escribe o elige una pregunta…');
  const typingRef = useRef(null);

  useEffect(() => () => clearInterval(typingRef.current), []);

  const typeInto = (key) => {
    setCurrentKey(key);
    setHint('Escribe o elige una pregunta…');
    const text = SCENARIOS[key].q;
    clearInterval(typingRef.current);
    setTyped('');
    let i = 0;
    typingRef.current = setInterval(() => {
      i += 1;
      setTyped(text.slice(0, i));
      if (i >= text.length) clearInterval(typingRef.current);
    }, 22);
  };

  const ask = () => {
    if (!currentKey) { setHint('Elige una pregunta primero…'); return; }
    clearInterval(typingRef.current);
    setTyped(SCENARIOS[currentKey].q);
    setResult(null);
    setThinking(true);
    setTimeout(() => {
      setThinking(false);
      setResult(SCENARIOS[currentKey]);
    }, 700);
  };

  return (
    <div className="bg-panel border border-line rounded-tile shadow-tile">
      {/* Cabecera plegable */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="w-full flex items-center gap-3 px-[22px] py-4 text-left"
      >
        <span className="w-9 h-9 rounded-nav bg-acc-soft text-acc-deep flex items-center justify-center shrink-0">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
          </svg>
        </span>
        <span className="min-w-0">
          <span className="block text-[15px] font-semibold text-ink leading-tight">Asistente IA · BusinessClipping</span>
          <span className="block text-xs text-mut">Pregunta sobre tu actividad de LinkedIn en lenguaje natural</span>
        </span>
        <span className="ml-auto flex items-center gap-3 shrink-0">
          <span className="inline-flex items-center gap-1 text-[10px] font-bold tracking-[.1em] uppercase px-[9px] py-[3px] rounded-full bg-acc-soft text-acc-deep">
            Datos reales
          </span>
          <svg className={`w-5 h-5 text-mut transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </span>
      </button>

      {/* Cuerpo */}
      {open && (
        <div className="px-[22px] pb-5 pt-1">
          <div className="flex gap-2 mb-2.5">
            <input
              type="text"
              readOnly
              value={typed}
              placeholder={hint}
              aria-label="Pregunta a la IA"
              className="flex-1 h-[38px] px-3 rounded-input border border-line bg-panel text-ink text-[13px] placeholder:text-mut focus:outline-none"
            />
            <button
              type="button"
              onClick={ask}
              className="inline-flex items-center gap-[7px] px-[15px] py-2 rounded-btn text-[12.5px] font-semibold bg-acc-fill text-white hover:bg-acc-fill-h transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14M13 6l6 6-6 6" />
              </svg>
              Preguntar
            </button>
          </div>

          {/* Preguntas sugeridas */}
          <div className="flex flex-wrap gap-1.5">
            {Object.keys(SCENARIOS).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => typeInto(key)}
                className="px-[11px] py-1.5 rounded-nav border border-line bg-panel text-ink2 text-xs hover:border-line2 hover:text-ink transition-colors"
              >
                {SCENARIOS[key].q}
              </button>
            ))}
          </div>

          {/* Estado pensando */}
          {thinking && (
            <div className="flex items-center gap-2 text-sm text-mut pt-3">
              <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              La IA está consultando tu base de datos…
            </div>
          )}

          {/* Resultados */}
          {result && !thinking && (
            <div className="mt-4 bg-panel2 border border-line rounded-tile p-4">
              <p className="text-sm text-ink2 leading-relaxed mb-4">{result.summary}</p>

              <div className="grid grid-cols-3 gap-2.5 mb-4">
                {result.kpis.map((k) => (
                  <div key={k.label} className="bg-panel border border-line rounded-lg px-3.5 py-2.5">
                    <p className="text-[11px] text-mut font-medium mb-1">{k.label}</p>
                    <p className={`text-[22px] font-semibold leading-none ct-mono ${k.cls}`}>{k.value}</p>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-1.5 mb-2 text-xs text-mut">
                <span className="w-2.5 h-2.5 rounded-[3px]" style={{ backgroundColor: result.color }} />
                {result.legend}
              </div>
              <div className="h-[260px]">
                <ResultChart scenario={result} />
              </div>

              <p className="mt-3 text-[11px] text-mut">
                Calculado desde Supabase · usuario demo · ventana de 7 y 30 días
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
