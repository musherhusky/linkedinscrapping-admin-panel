# Asistente de IA — Fase 2: Insights proactivos (cron + alertas) — Diseño

Fecha: 2026-06-15
Estado: Borrador (depende de Fase 1)
Repo: linkedinscrapping-admin-panel
Spec previa: 2026-06-15-asistente-ia-panel-design.md (Fase 1)

## Objetivo

Pasar de "insights bajo demanda" (Fase 1, lazy) a **insights verdaderamente proactivos**:
- Precalcular los insights de cada usuario **por adelantado**, en un horario, sin que nadie abra el panel.
- Notificar al usuario **fuera de la app** (email y/o centro de notificaciones in-app) cuando algo relevante cambia.

Premisa clave: **reutiliza la lógica de generación de insights de Fase 1**. La Fase 2 no reinventa el análisis; solo cambia *quién dispara* la generación (un cron, para todos) y *añade entrega* (notificaciones).

## Qué hereda de Fase 1

- `dataTools` (análisis determinista de deltas/caídas/picos/top movers).
- La función de generación de insight (SQL barato + redacción opcional con Claude).
- Tabla `insights` (`user_id`, `date`, `blocks` jsonb, `created_at`, único por `(user_id, date)`).
- Contrato de bloques tipados y `MessageRenderer` para render.

La generación se refactoriza (si no lo está ya) a una función pura reutilizable:
`generateInsightForUser(user_id, date) -> blocks` — llamada tanto por `/api/insights` (lazy)
como por el cron (batch).

## Arquitectura (Fase 2)

```
[Vercel Cron]  (schedule en vercel.json)
     │  dispara en horario (p.ej. diario 06:00 UTC)
     ▼
[/api/insights-cron]  (protegido por CRON_SECRET)
     │  1. selecciona usuarios "activos"
     │  2. por cada usuario (en lotes):
     │        - generateInsightForUser(user_id, today)
     │        - upsert en `insights`
     │        - si hay insight "notificable" → encola notificación
     ▼
[Capa de entrega]
     ├─ in-app: tabla `notifications` (badge + centro de notificaciones)
     └─ email: proveedor (Resend / Supabase / etc.) — opcional, configurable
```

Piezas nuevas respecto a Fase 1:
1. `/api/insights-cron` — endpoint disparado por Vercel Cron, no por el usuario.
2. Definición de "usuario activo" y batching.
3. Capa de entrega: tabla `notifications` (in-app) y/o email.
4. Centro de notificaciones en el front.

## Sección A: El cron job

- **Schedule en `vercel.json`** (`crons`): empezar con **1 vez al día** (compatible con plan Hobby,
  que limita frecuencia y nº de crons). En Pro se puede subir frecuencia.
- **Protección:** el endpoint valida una cabecera/secreto (`CRON_SECRET`) para que no sea invocable
  públicamente. Vercel envía el header de autorización del cron.
- **Idempotencia:** usa el `upsert` por `(user_id, date)` de la tabla `insights`. Reejecutar el mismo
  día no duplica; reemplaza.
- **Tolerancia a fallos:** el fallo de un usuario no aborta el lote; se registra y se continúa.

## Sección B: Selección de usuarios y batching

- **"Usuario activo":** definir criterio (p.ej. con plan vigente en `user_plans`, o con actividad
  reciente en `activity_log` en los últimos N días). Evita gastar LLM/cómputo en cuentas inactivas.
- **Batching y timeouts:** procesar en lotes para no exceder el timeout de la función serverless.
  Si el volumen crece, opciones:
  - paginar usuarios y procesar X por invocación (el cron corre varias veces o se auto-encadena), o
  - encolar trabajo (cola ligera / tabla `insight_jobs`) y drenarla.
  - Empezar simple (lote único) y escalar solo si hace falta — YAGNI.
- **Coste:** mantener la detección determinista (SQL) y limitar la redacción LLM a insights que
  realmente cambian (umbral), no a todos los usuarios cada día.

## Sección C: Entrega / notificaciones

### In-app (recomendado primero)
- Tabla `notifications`: `id`, `user_id`, `type`, `title`, `body`, `insight_date`, `read` (bool),
  `created_at`. RLS por `user_id`.
- El cron inserta una fila cuando el insight supera un umbral de relevancia ("notificable").
- Front: badge en el header + panel/centro de notificaciones que enlaza a `InsightsPage`.

### Email (opcional, configurable por usuario)
- Proveedor de email (Resend u otro). Plantilla con resumen del insight + enlace al panel.
- Preferencia por usuario en `user_settings` (`email_insights` on/off) — respetar opt-out.
- Enviar solo insights notificables, con frecuencia máxima (p.ej. 1/día) para no spamear.

### Umbral "notificable"
- Definir reglas: variación porcentual mínima (p.ej. |delta| >= 20%), aparición de un pico/caída,
  o un nuevo "top mover". Evita notificar ruido.

## Sección D: Cambios de infraestructura

- `vercel.json`: añadir bloque `crons` con `/api/insights-cron` y su schedule.
- Variables de entorno nuevas:
  ```
  CRON_SECRET=
  RESEND_API_KEY=            # solo si se habilita email
  EMAIL_FROM=               # solo si se habilita email
  ```
- Migración Supabase: tabla `notifications` (RLS por `user_id`) y, si se usa email,
  campo `email_insights` en `user_settings`.
- Refactor: extraer `generateInsightForUser(user_id, date)` como función compartida por
  `/api/insights` y `/api/insights-cron`.

## Sección E: Seguridad y testing

### Seguridad
| Riesgo | Mitigación |
|---|---|
| Endpoint cron invocable por terceros | Validar `CRON_SECRET`; rechazar sin el header correcto |
| Fuga de datos entre usuarios en batch | `generateInsightForUser` siempre ligado a un `user_id`; nunca queries cruzadas |
| Spam de emails | Opt-in/opt-out por usuario; frecuencia máxima; solo insights notificables |
| Coste descontrolado en batch | Redacción LLM solo para insights notificables; selección de usuarios activos |
| Timeout de función | Batching/paginación; un fallo por usuario no aborta el lote |

### Testing
- `/api/insights-cron` (integración): rechaza sin `CRON_SECRET`; con secreto válido procesa N usuarios
  mock y hace upsert idempotente (reejecución no duplica).
- Selección de usuarios: solo "activos" entran al lote.
- Umbral notificable: inserta `notifications` solo cuando se supera el umbral; no inserta con cambios menores.
- Tolerancia a fallos: un usuario que lanza error no impide procesar al resto.
- Email (si aplica): respeta `email_insights = off`; no envía a usuarios opt-out.
- Centro de notificaciones (front): muestra no leídas, marca como leídas, enlaza a InsightsPage.

## Orden de implementación sugerido (Fase 2)

1. Refactor `generateInsightForUser` como función compartida.
2. `/api/insights-cron` + `CRON_SECRET` + `vercel.json crons` (sin notificaciones aún) → precálculo.
3. Tabla `notifications` + umbral notificable + centro de notificaciones in-app.
4. (Opcional) Email con opt-in en `user_settings`.
