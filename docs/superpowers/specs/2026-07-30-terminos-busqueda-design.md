# Pestaña "Términos" (búsqueda por palabra clave) — Diseño

Fecha: 2026-07-30
Estado: Aprobado (pendiente de revisión del spec por el usuario)
Repo: linkedinscrapping-admin-panel (admin panel; React + Vite + Supabase, deploy en Vercel)

## Objetivo

Agregar una tercera categoría de "target" de monitoreo, junto a Empresas y Personas: términos de búsqueda por palabra clave que el scraper usa para rastrear posts de LinkedIn que los mencionen. El usuario gestiona su propia lista desde una nueva pestaña del panel.

## Ramas y estrategia de sincronización

El repo mantiene dos líneas de código activas:
- **`develop`** — coincide exactamente con el tag `v1.0.0`. Es la base más simple (sin sistema de planes).
- **`v2`** — rama activa actual, 92 commits por delante de `develop`. Incluye un sistema de límites por plan (`max_urls`) que no existe en `develop`.

Flujo:
1. Implementar la feature completa en `develop` (tabla, RLS, componente, entrada de nav).
2. Portar a `v2`. Al inspeccionar el código real de `v2` se confirmó que la divergencia es mayor a la esperada: usa `react-i18next` (sin texto hardcodeado), design tokens CSS (`bg-panel`, `text-ink`, `var(--good)`, etc.) y Empresas/Personas ya no son tabs de sidebar sino sub-tabs dentro de `ConfigSection.jsx`. Por eso:
   - La **migración SQL** (tabla + RLS) sí se hace cherry-pick literal — es portable sin cambios.
   - El **componente UI** se reescribe siguiendo las convenciones de `v2` (claves i18n nuevas, tokens, integrado como sub-tab de `ConfigSection`) en vez de cherry-pickearse tal cual.
3. Migración adicional **solo en `v2`**, sin equivalente en `develop`: extender el trigger de límite de plan (`check_user_url_limit`) para que cuente también los términos de búsqueda activos. Esto exige además actualizar el conteo cliente-side ya existente en `EmpresasTab.jsx`/`PersonasTab.jsx` (ambos ya suman URLs activas para mostrar `X/max_urls`), para que incluyan `target_search_terms` y no queden desincronizados con el trigger.

## Esquema de datos

Tabla nueva `target_search_terms`, con el mismo prefijo y estructura que `target_companies` / `target_people`:

| columna      | tipo         | notas                                            |
|--------------|--------------|---------------------------------------------------|
| `id`         | uuid, PK     | default `gen_random_uuid()`                        |
| `user_id`    | uuid, FK     | referencia a `auth.users`, RLS por `user_id = auth.uid()` |
| `term`       | text         | trim, no vacío, único por usuario                  |
| `active`     | boolean      | default `true`                                     |
| `created_at` | timestamptz  | default `now()`                                    |

RLS: misma política que `target_companies`/`target_people` (select/insert/update/delete solo si `user_id = auth.uid()`).

Se evaluaron y descartaron dos alternativas: una tabla polimórfica única `targets(type, value)` para las tres entidades, y guardar los términos como array en `user_settings`. Ambas complican las políticas RLS y el modelo de datos actual sin necesidad real — la tabla dedicada es consistente con el patrón existente y la más simple de portar entre ramas.

## Componente UI

Nuevo archivo `src/components/TerminosTab.jsx`, calcado de `EmpresasTab.jsx` pero simplificado:

- Carga los términos del usuario (`loadTerms`) ordenados por `created_at desc`.
- Alta **individual únicamente** (sin bulk import, a diferencia de Empresas/Personas): un input de texto, valida no-vacío y no-duplicado en la lista local antes de insertar.
- Lista con buscador de texto libre y paginación (`PAGE_SIZE = 20`), reutilizando los componentes compartidos de `ui.jsx` (`btn`, `input`, `Spinner`, `PageHeader`).
- Cada fila: término + toggle activo/inactivo + botón eliminar, mismo patrón visual que `EmpresasTab`.

Integración en `Dashboard.jsx`:
- Nueva entrada `{ id: 'terminos', label: 'Términos', icon: <lupa> }` en `mainTabs`, ubicada entre Personas y Estadísticas.
- Render condicional: `activeTab === 'terminos' && <TerminosTab userId={session.user.id} />`.

## Extensión exclusiva de v2: límite de plan

`v2` ya tiene un trigger compartido (`check_user_url_limit`, ver `supabase/migrations/20260611_enforce_url_limit.sql`) que cuenta URLs activas en `target_companies` + `target_people` contra el `max_urls` del plan del usuario. Los términos de búsqueda deben contar dentro de ese mismo límite.

Nueva migración en `v2` (sin equivalente en `develop`, que no tiene sistema de planes):
- Crear `target_search_terms` con el mismo RLS.
- Índice parcial `idx_target_search_terms_user_active` (mismo patrón que las otras dos tablas).
- Extender `check_user_url_limit()` para incluir `target_search_terms` en el `UNION ALL` del conteo.
- Agregar triggers `trg_check_url_limit_terms_ins` / `trg_check_url_limit_terms_upd` sobre `target_search_terms`, mismo patrón AFTER STATEMENT que las tablas existentes.

## Testing

No hay suite de tests automatizados en el repo para estos componentes (Empresas/Personas tampoco los tienen) — verificación manual en navegador:
- Alta de término válido, rechazo de vacío/duplicado.
- Toggle activo/inactivo y eliminar.
- Estado vacío y buscador/paginación con >20 términos.
- En `v2`: intentar superar `max_urls` del plan combinando empresas + personas + términos activos y confirmar que el trigger lo bloquea.
