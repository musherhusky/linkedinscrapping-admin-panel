# Badge de origen "Término de búsqueda" en posts — Diseño

Fecha: 2026-07-31
Estado: Aprobado (pendiente de revisión del spec por el usuario)
Repo: linkedinscrapping-admin-panel (admin panel; React + Vite + Supabase, deploy en Vercel)

## Objetivo

El backend (ya desplegado en producción) agregó un tercer valor posible a `posts.source_type`: `'term'`, junto a los ya existentes `'company'`/`'person'`. Cuando `source_type = 'term'`, la nueva columna `posts.search_term` (TEXT, nullable) contiene el término de búsqueda que generó ese post (ej. `"Vidrala"`); para `'company'`/`'person'` siempre es `NULL`.

El frontend debe mostrar este tercer origen en el badge que ya existe para Empresa/Persona, sin tocar el comportamiento de esos dos casos.

## Alcance

- Solo el badge visual. No se agrega ningún filtro nuevo por tipo de fuente — hoy no existe ninguno en el dashboard (solo hay filtro por estado y por repost), y el usuario decidió no agregar uno como parte de este trabajo.
- No hay tipos TypeScript que actualizar — el repo es 100% `.jsx`, sin `.ts`/`.tsx` en ningún lado.
- La query de posts en ambas ramas usa `select('*')`, así que `search_term` llega automáticamente sin tocar el fetch.

## Ramas

Igual que la feature de Términos anterior: se implementa en `develop` (línea v1, más simple) y en `v2` (línea con i18next + design tokens) por separado, siguiendo las convenciones ya establecidas de cada una — no se porta código de una a otra, cada una tiene su propia versión del cambio. Luego `develop` se mergea a `main` (que sigue la línea v1) para llegar a producción, igual que la vez anterior.

## Diseño en `v2`

Archivo: `src/components/PostsTab.jsx`. Hay DOS bloques casi idénticos que hoy son un ternario binario `source_type === 'person' ? persona : empresa`:
- `PostCard` (vista lista)
- `PostGridCard` (vista grid — exclusiva de v2, no existe en develop)

Ambos pasan a un if/else de 3 ramas: `'person'` sin cambios, `'term'` nuevo con badge `🔍 {t('posts.sourceTerm', { term: post.search_term })}`, cualquier otro valor (incluye `'company'`) sin cambios.

Nuevo token de color en `src/index.css`, junto a `--tag-empresa`/`--tag-persona`/`--tag-viral` ya existentes (línea 36-38): `--tag-termino: #0D9488` (teal), mismo patrón (color fijo, sin variante dark).

Nueva clave i18n `posts.sourceTerm` con interpolación en `src/i18n/locales/es.json` (`"Término: {{term}}"`) y `en.json` (`"Term: {{term}}"`), junto a `sourcePerson`/`sourceCompany` ya existentes.

## Diseño en `develop`

Archivo: `src/components/PostsTab.jsx`. Un solo bloque (no existe vista grid en esta rama):

```jsx
<span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
  post.source_type === 'person' ? 'bg-purple-50 text-purple-700' : 'bg-gray-100 text-gray-600'
}`}>
  {post.source_type === 'person' ? '👤 Persona' : '🏢 Empresa'}
</span>
```

Pasa al mismo if/else de 3 ramas, sin i18n (esta rama no lo usa) y con clase Tailwind directa `bg-teal-50 text-teal-700` (mismo tono teal que v2, expresado en la paleta Tailwind estándar en vez de un token custom, para no introducir un sistema de tokens que esta rama no tiene). Texto hardcodeado: `` `🔍 Término: ${post.search_term}` ``.

## Testing

Sin suite de tests automatizados (igual que el resto del repo). Verificación manual: en cada rama, con un post real que tenga `source_type = 'term'` y `search_term` poblado (ya existe en producción según el backend), confirmar que el badge se ve correcto en ambas vistas donde aplique, y que Empresa/Persona no cambiaron visualmente.
