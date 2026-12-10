# Asistente de IA para el panel de administración — Diseño

Fecha original: 2026-06-15 · Revisado: 2026-08-06
Estado: En revisión (nunca se aprobó formalmente ni se implementó — ver "Estado real del código" abajo)
Repo: linkedinscrapping-admin-panel (admin panel; React + Vite + Supabase, deploy en Vercel)

## Estado real del código (revisión 2026-08-06)

Este spec quedó sin tocar desde junio. Antes de retomarlo, esto es lo que cambió o lo que el spec daba por sentado y no es (todavía) cierto:

- **No existe ningún backend en este repo.** Hoy es un SPA estático (Vite + Supabase desde el browser). No hay carpeta `api/`, `vercel.json` solo tiene el rewrite catch-all. Este spec es, literalmente, la primera pieza de servidor que tendría el proyecto — no es un ajuste menor.
- **Modelos desactualizados, y proveedor cambiado a OpenRouter.** El spec original nombraba `claude-opus-4-8` / `claude-sonnet-4-6` llamados directo vía `@anthropic-ai/sdk`. Se actualizó a modelos vigentes y a OpenRouter como proveedor (decisión tomada en esta revisión, ver Sección 3) para poder cambiar de modelo/proveedor por costo o necesidad sin rediseñar el tool-calling.
- **Faltan las entidades nuevas.** `target_search_terms`, `categories` y `category_items` (features de Términos y Categorías, construidas después de junio) no están contempladas como fuente de datos del asistente. Ver Sección 2a actualizada.
- **`<KpiCard>` no vive en `src/components/ds`.** Ese directorio existe (`Button`, `Input`, `Toggle`, `Tile`, `Select`, `Caps`, `Badge`, `Alert`, `Progress`) pero `KpiCard` hoy es un componente local de `DashboardTab.jsx`. Hay que extraerlo a `ds/` como parte de este trabajo si el asistente lo va a reutilizar.
- **Ya existe un `AiAssistant.jsx`**, pero es una demo estática: 3 preguntas precargadas con respuestas hardcodeadas (sin backend real, sin Supabase). La implementación real de este spec lo reemplaza, no coexiste con él.
- **Rama destino: sin decidir todavía.** El repo tiene dos ramas activas — `develop` (→ `main`/producción, español hardcodeado, sin dark mode) y `v2` (preview, i18n + design tokens + dark mode, sistema de límites por plan). Las menciones del spec a theming/dark mode/i18n solo tienen sentido tal cual en `v2`. Esto se decide antes de escribir el plan de implementación, no en este documento.
- **Credenciales pendientes.** `ANTHROPIC_API_KEY` (server-side) y `SUPABASE_SERVICE_ROLE_KEY` no están provisionadas. No bloquea escribir el código, sí bloquea probarlo end-to-end — se resuelve más adelante, cuando haga falta.

## Objetivo

Añadir un asistente de IA que:
1. Responda dudas del usuario sobre su panel y sus KPIs **analizando sus datos reales** (no solo explicaciones genéricas).
2. Genere **insights proactivos** ("tus reacciones bajaron 20% esta semana") que el usuario ve sin tener que preguntar.

Enfoque de acceso a datos: **híbrido** (herramientas predefinidas + escape acotado validado).
Aislamiento: **multiusuario estricto** — cada usuario solo analiza sus propias filas (`user_id`).

## Alcance por fases

- **Fase 1 (este spec): Chat + Insights lazy.**
  - Chat flotante global para preguntas libres sobre datos reales.
  - Sección "Insights" con generación *on-demand* cacheada por día.
  - Respuestas con bloques tipados (texto + KPI cards + gráficas Recharts + tablas).
  - Histórico de conversaciones persistido (para que el dueño del panel analice qué se pide).
- **Fase 2 (prevista, NO en este spec): Proactivo real.**
  - Vercel Cron que precalcula insights para todos los usuarios y habilita alertas/email/notificaciones.
  - Reutiliza la misma lógica de generación de insights de Fase 1.

## Decisión: dónde vive el backend

Las Vercel Functions se añaden **en este repo (admin panel)**, no en el proyecto de scraping.
- El scraping *escribe* datos en Supabase (ingesta); el admin panel *lee y razona* sobre ellos.
- El asistente solo necesita lectura de Supabase + servir al frontend de este repo → mismo deploy, mismo `git push`.
- Evita acoplar dos proyectos con ciclos de release y credenciales distintos.

## Arquitectura (Fase 1)

```
[Browser / React]
  ├─ AssistantWidget (chat flotante global)
  └─ InsightsPage (sección en sidebar)
        │  fetch con JWT del usuario (Supabase auth)
        ▼
[Vercel Functions — en este repo]
  ├─ /api/assistant   → chat con tool-calling + streaming
  └─ /api/insights    → genera/lee insight del día (lazy)
        │  valida JWT → user_id
        ▼
[dataTools.ts]  ← única puerta a Supabase; SIEMPRE filtra por user_id
        ▼
[Supabase Postgres]
   + tablas nuevas: insights, assistant_conversations, assistant_messages
```

Tres piezas independientes y testeables:
1. `/api/assistant` — orquesta chat + tool-calling + streaming.
2. `dataTools` — biblioteca de funciones de datos (predefinidas + escape acotado); única puerta a Supabase.
3. `/api/insights` — genera/lee el insight diario (lazy).

## Sección 2: Capa `dataTools` (corazón del híbrido)

Única puerta entre la IA y Supabase. Reglas que aplica siempre:
- `user_id` **forzado por código** (viene del JWT, nunca del prompt del modelo).
- Devuelve **datos + metadatos** para que el front pinte cards/gráficas.
- Límites duros (`LIMIT`, rango de fechas máximo).

### 2a. Herramientas predefinidas

Tablas reales del proyecto: `posts`, `target_companies`, `target_people`, `target_search_terms`, `lists`, `list_items`,
`activity_log`, `post_categories`, `post_topics`, `categories`, `category_items`, `user_plans`, `user_settings`, `user_sync_hours`.

| Tool | Devuelve | Tablas |
|---|---|---|
| `getOverviewKpis(period)` | totales y deltas vs periodo anterior (posts, empresas, personas, términos, listas) | varias (head count) |
| `getActivitySeries(period, granularity)` | serie temporal para gráfica de línea/área | `activity_log` |
| `getPostsBreakdown(period, dimension)` | agregado por category/topic/tipo de contenido | `posts`, `post_categories`, `post_topics` |
| `getReactionsBreakdown(period)` | desglose de reacciones | `posts` |
| `getTopItems(entity, metric, limit)` | top empresas/personas/términos/listas por una métrica | `target_*`, `lists` |
| `getCategoryBreakdown(period)` | actividad agrupada por categoría de usuario (`categories`) | `category_items`, `categories`, `posts` |

El modelo elige tool + parámetros; los números salen del SQL, no del modelo.

### 2b. Escape acotado: `runScopedQuery`

- No ejecuta SQL libre del modelo. El modelo pasa una **consulta estructurada**
  (tabla permitida + columnas + filtros + agregación + orden + límite).
- El código la traduce a una query de Supabase **validada**:
  - whitelist de tablas y columnas (las del proyecto),
  - solo lectura (sin insert/update/delete),
  - `user_id` siempre inyectado,
  - `LIMIT` máximo y rango de fechas máximo.
- Petición fuera de whitelist → error controlado, no se ejecuta.

### 2c. Reutilización

`getActivitySeries`, `getOverviewKpis`, etc. reutilizan la lógica existente de
`src/lib/activitySeries.js` y `src/lib/periods.js` → asistente y panel nunca se contradicen en números.

## Sección 3: Endpoint `/api/assistant`

```
POST /api/assistant  { messages: [...] }   (+ Authorization: Bearer <jwt>)
  1. Verifica JWT con Supabase → user_id  (si falla → 401)
  2. Construye llamada al modelo (vía OpenRouter, ver "Proveedor" abajo):
       - system prompt (rol, tablas/tools disponibles, formato de bloques, reglas)
       - tools = definiciones de dataTools (2a + 2b)
       - messages del historial
  3. LOOP de tool-calling:
       while (el modelo pide tools):
         - ejecuta cada tool en dataTools con user_id forzado
         - devuelve tool_result al modelo
       hasta respuesta final con bloques
  4. Stream al browser (SSE / ReadableStream)
```

Decisiones:
- **Proveedor: OpenRouter**, no el SDK de Anthropic directo. Motivo: permite cambiar de proveedor/modelo por costo o necesidad sin tocar el loop de tool-calling ni el contrato de bloques — OpenRouter ya resuelve la traducción cross-provider del formato de tools, así que no la construimos nosotros. La latencia extra del salto no importa acá porque el uso es en segundo plano (chat async + insights lazy), no un requisito de tiempo real.
- Modelo: `anthropic/claude-opus-5` para análisis; `anthropic/claude-sonnet-5` opción más barata para preguntas simples; considerar un modelo chico para clasificar la complejidad de la pregunta antes de elegir (env `ASSISTANT_MODEL`, formato `<proveedor>/<modelo>` de OpenRouter — cambiar de proveedor es cambiar este valor).
- `user_id` cerrado por closure: las tools se instancian ligadas al user del token; el modelo no puede pedir otro.
- Streaming de texto en vivo; bloques estructurados emitidos al cerrarse.
- Límite de iteraciones de tool-loop por turno.
- Errores de tool → `tool_result` con `is_error` para que el modelo reformule, sin romper la request.
- Historial: persistido (ver tablas abajo), incluyendo qué modelo respondió cada turno — ver "Log para comparación entre modelos".

### Persistencia de conversaciones

- `assistant_conversations`: `id`, `user_id`, `created_at`, `title?`.
- `assistant_messages`: `id`, `conversation_id`, `user_id`, `role`, `content` (jsonb con bloques),
  `model` (text, null en mensajes de `role = 'user'`), `tools_used` (jsonb), `created_at`.
- RLS por `user_id` (cada usuario ve solo su histórico). El admin consulta en Supabase para análisis.
- Se guarda pregunta, respuesta final, qué modelo respondió y qué tools se usaron.

### Log para comparación entre modelos

Motivación: poder tomar, más adelante, peticiones reales ya hechas y volver a lanzarlas contra otro
modelo (casi-manual, sin pipeline de evaluación automática) para ver si el resultado es similar.
Para que ese replay sea válido, hace falta el mismo contexto exacto que vio el modelo original — no
solo la pregunta, porque los datos subyacentes (posts, KPIs) pueden haber cambiado para cuando se
haga la comparación.

- `model` en `assistant_messages` (arriba) guarda qué modelo generó esa respuesta.
- `tools_used` deja de ser solo "qué tools se llamaron": para cada tool call guarda
  `{ tool, args, result }` — argumentos **y resultado real** devuelto por `dataTools` en ese momento.
  Así el proceso de comparación reconstruye la conversación completa (system prompt + historial de
  `assistant_messages` de esa `conversation_id` + los `tool_result` ya capturados) y se la manda a un
  modelo distinto **sin volver a ejecutar las tools** — el dato que vio el modelo original queda fijo,
  la única variable es el modelo.
- Esto no agrega infraestructura nueva: es enriquecer datos que ya se iban a persistir para el
  histórico de conversaciones. No incluye scoring automático ni un job programado — es deliberadamente
  el mínimo necesario para que ese proceso manual sea posible cuando haga falta.

## Sección 4: Insights lazy (`/api/insights`)

```
GET /api/insights   (+ JWT)
  1. user_id del token
  2. ¿existe en `insights` un registro de HOY para este user?
       SÍ  → devolverlo (cache hit)
       NO  → generar:
              a. análisis "barato" en dataTools (deltas semana vs semana, caídas/picos,
                 top movers) → SQL/JS, sin LLM
              b. (opcional) pasar los números a Claude para redactar el texto natural (1 llamada)
              c. guardar en `insights` (user_id, date, blocks jsonb)
              d. devolverlo
```

- Tabla `insights`: `id`, `user_id`, `date`, `blocks` (jsonb), `created_at`. Único por `(user_id, date)`.
- Detección de "qué cambió" determinista (SQL); LLM solo redacta → barato, sin cifras inventadas.
- `InsightsPage` hace `GET /api/insights` al entrar y pinta cards/gráficas.
- Deja listo el camino para Fase 2 (el cron llamaría a la misma generación para todos por adelantado).

## Sección 5: Formato de bloques + render en el front

Contrato de bloques (única fuente de verdad para chat e insights):

```ts
type Block =
  | { type: "text";  content: string }                       // markdown
  | { type: "kpi";   label: string; value: number|string;
      delta?: number; format?: "number"|"percent"|"currency" }
  | { type: "chart"; chartType: "line"|"area"|"bar"|"pie";
      title: string; data: object[]; xKey: string; yKeys: string[] }
  | { type: "table"; columns: {key,label}[]; rows: object[] }
```

Componentes:

```
src/components/assistant/
  ├─ AssistantWidget.jsx     // botón flotante + panel de chat (global en App.jsx)
  ├─ ChatThread.jsx          // lista de mensajes, maneja streaming
  ├─ MessageRenderer.jsx     // dispatcher: recorre blocks[] → componente por type
  ├─ blocks/
  │    ├─ TextBlock.jsx      // markdown
  │    ├─ KpiBlock.jsx       // reusa <KpiCard> de src/components/ds
  │    ├─ ChartBlock.jsx     // reusa Recharts (Line/Area/Bar/Pie)
  │    └─ TableBlock.jsx
  └─ useAssistant.js         // hook: estado del chat, fetch streaming, persistencia
```

- `MessageRenderer` es un dispatcher por `block.type`; cada bloque es un componente aislado y testeable.
- Reutiliza design system (`src/components/ds`), Recharts, theming (dark mode/tokens) e i18n. **Nota:** `KpiCard` no existe hoy en `src/components/ds` (ver "Estado real del código" arriba) — extraerlo de `DashboardTab.jsx` a `ds/KpiCard.jsx` es un paso previo de esta tarea, no algo ya disponible.
- Reemplaza `src/components/AiAssistant.jsx` (demo estática con 3 preguntas hardcodeadas) en vez de coexistir con él.
- `InsightsPage.jsx` (nueva entrada en sidebar) usa el **mismo** `MessageRenderer` sobre los blocks
  de `/api/insights`. Cero duplicación entre chat e insights.
- Streaming pinta `TextBlock` en vivo; KPI/chart/table aparecen al cerrarse su evento.

## Sección 6: Seguridad y testing

### Seguridad

| Riesgo | Mitigación |
|---|---|
| Fuga de datos entre usuarios | `user_id` del JWT por closure; toda tool lo inyecta. RLS como segunda barrera |
| API key OpenRouter / service key expuestas | Solo en env vars de Vercel (server). Nunca en el browser |
| SQL injection / queries arbitrarias | Sin text-to-SQL crudo. `runScopedQuery` valida whitelist, solo lectura, límites |
| Prompt injection (dato scrapeado malicioso) | Tools solo lectura y catálogo cerrado; ninguna acción destructiva ni fuera del `user_id` |
| Coste / abuso | Límite de iteraciones tool-loop; rate-limit por `user_id`; modelo barato para preguntas simples |
| Rewrite catch-all de Vercel | Excluir `/api/*` del rewrite a `index.html` |
| Secretos en `.env` | `.env` en `.gitignore`; documentar en `.env.example` |

### Testing

- `dataTools` (unit): filtro por usuario, límites, forma de salida. **Crítico:** no devuelve datos de otro `user_id`.
- `runScopedQuery` (unit): acepta whitelist; rechaza tabla/columna fuera de lista, escritura, límites excedidos.
- `/api/assistant` (integración): mock de OpenRouter, turno con tool-calling, arma bloques; caso 401 sin JWT.
- `/api/insights` (integración): cache hit (sin regenerar) vs cache miss (genera y guarda).
- Front (`MessageRenderer`): cada tipo de bloque renderiza su componente; bloque desconocido no rompe la UI.

### Variables de entorno (`.env.example`)

```
OPENROUTER_API_KEY=
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
ASSISTANT_MODEL=anthropic/claude-opus-5
```

Ninguna de estas cuatro está provisionada todavía (ver "Estado real del código" arriba) — son server-side (Vercel Functions), no van en el `.env` del frontend actual (`VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY`).

## Cambios de infraestructura

- Ajustar `vercel.json` para excluir `/api/*` del rewrite catch-all.
- Migración Supabase: tablas `insights`, `assistant_conversations` (con la columna `model` en
  `assistant_messages`, ver Sección 3), con RLS por `user_id`.
- Dependencia nueva: cliente HTTP para OpenRouter — su API es compatible con el formato de OpenAI, así
  que alcanza con el paquete `openai` apuntado a `https://openrouter.ai/api/v1` (sin SDK propietario
  de un proveedor específico), o `fetch` directo si se prefiere no sumar una dependencia.
