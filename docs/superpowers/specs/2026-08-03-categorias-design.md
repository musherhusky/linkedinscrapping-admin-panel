# Categorías personalizadas para Empresas/Personas/Términos — Diseño

Fecha: 2026-08-03
Estado: Aprobado (pendiente de revisión del spec por el usuario)
Repo: linkedinscrapping-admin-panel (admin panel; React + Vite + Supabase, deploy en Vercel)

## Objetivo

Permitir que cada usuario clasifique sus Empresas, Personas y Términos de búsqueda en categorías propias (ej: Clientes, Asociaciones, Competidores). Una categoría es una etiqueta libre definida por el usuario — no una lista fija global — y un mismo elemento puede tener varias categorías a la vez.

## Alcance

- Aplica a las tres entidades existentes: Empresas, Personas, Términos.
- Selección múltiple opcional (0 o más categorías por elemento).
- Gestión de categorías (crear, renombrar, eliminar) dentro de Configuración/Settings.
- Creación rápida de una categoría nueva desde el propio formulario de alta de empresa/persona/término, sin salir del formulario.
- Sin color por categoría — tag de texto plano, mismo estilo neutro que el resto de badges de la UI.
- Sin límite de plan asociado — las categorías son metadata, no cuentan contra `max_urls`.
- Sin filtro por categoría en Posts/Dashboard en esta versión (se puede pedir aparte después, como con Términos).
- Se implementa en las dos ramas activas (`develop`/v1 y `v2`/preview), siguiendo las convenciones propias de cada una, y `develop` se mergea a `main` como en las features anteriores.

## Modelo de datos

Dos tablas nuevas, mismo patrón de RLS por `user_id` que el resto del esquema:

```sql
categories (
  id uuid PK,
  user_id uuid FK -> auth.users,
  name text NOT NULL,
  created_at timestamptz,
  UNIQUE (user_id, lower(name))   -- case-insensitive desde el inicio
)

category_items (
  id uuid PK,
  category_id uuid FK -> categories(id) ON DELETE CASCADE,
  user_id uuid FK -> auth.users,
  item_type text CHECK IN ('company', 'person', 'term'),
  item_id uuid,                   -- FK "lógica" a target_companies/target_people/target_search_terms.id según item_type
  created_at timestamptz,
  UNIQUE (category_id, item_type, item_id)
)
```

`category_items` es la relación muchos-a-muchos. Sigue el mismo patrón polimórfico que ya usa `list_items` (`source_type` + referencia, sin FK real cruzada — Postgres no soporta FK condicional según el valor de otra columna, y `list_items` ya resuelve el mismo problema así, solo que usando `url` como referencia; acá usamos `item_id` porque las tres tablas destino ya tienen `id` propio, más preciso que matchear por URL).

Borrar una categoría borra en cascada sus filas de `category_items` (`ON DELETE CASCADE` en `category_id`). Borrar una empresa/persona/término **no** limpia sus filas de `category_items` — quedan huérfanas. No se resuelve en esta versión (ver "Fuera de alcance"); el plan de implementación puede evaluar un trigger de limpieza si es trivial, pero no es requisito.

RLS en ambas tablas: select/insert/update/delete solo si `auth.uid() = user_id`, igual que el resto de tablas `target_*`.

## Gestión de categorías en Settings

Nueva pantalla `CategoriasTab.jsx`, calcada de `ListasTab.jsx` (que ya resuelve el mismo problema de gestión de un recurso nombrado por el usuario): alta, renombrar inline, eliminar con confirmación. Cada fila muestra cuántos elementos (empresas + personas + términos combinados) la usan; si tiene elementos asociados al eliminar, el mensaje de confirmación lo indica.

- **En `v2`:** nuevo ítem `'categorias'` en el array `items` de `ConfigSection.jsx`, junto a `'listas'` — mismo patrón de sub-tab dentro de Configuración, con i18next y design tokens.
- **En `develop`:** no existe `ConfigSection` con sub-tabs (cada sección es una pestaña de primer nivel en el sidebar). Se agrega `'categorias'` como pestaña nueva en `Dashboard.jsx`, junto a Empresas/Personas/Términos, con Tailwind plano y texto hardcodeado, igual que se hizo con Términos.

## Selector múltiple + creación rápida

Nuevo componente compartido `CategoryMultiSelect.jsx` (una versión por rama, siguiendo las convenciones visuales propias de cada una):

- Un control tipo `input` que muestra "N categorías seleccionadas" (o el equivalente a "Sin categoría" si hay 0), que abre un popover.
- Dentro del popover: un checkbox por cada categoría existente del usuario — mismo patrón de checkboxes que ya usa el modal "gestionar URLs" de `ListasTab.jsx`.
- Al pie del popover: un input de texto + botón para crear una categoría nueva al vuelo. Al crearla se inserta en `categories`, se marca automáticamente como seleccionada, y queda disponible para cargas futuras — sin cerrar el formulario de alta en curso ni perder los demás campos ya completados.

Se integra en el formulario de alta de `EmpresasTab.jsx`, `PersonasTab.jsx` y `TerminosTab.jsx` (las tres, en ambas ramas): al guardar el elemento, además del insert normal se insertan las filas correspondientes en `category_items`.

En las listas ya existentes de cada tab, cada fila muestra sus categorías como tags pequeños debajo del nombre, mismo estilo visual que los badges de origen de posts (`🔍 Término: ...`) pero en versión neutra sin color propio.

## Carga de categorías por fila

Como `category_items` no tiene FK real hacia `target_companies`/`target_people`/`target_search_terms` (relación polimórfica), no se puede usar el embed automático de PostgREST (`select('*, categories(*)')` no funciona sin una FK detectable). Cada tab, después de cargar sus filas, hace una segunda consulta: `category_items.select('item_id, categories(name)').eq('user_id', userId).eq('item_type', 'company'|'person'|'term')`, arma un mapa `item_id → [nombres]` en el cliente, y lo cruza con la lista ya cargada. Mismo enfoque de dos queries en paralelo que ya usa `ListDetail` dentro de `ListasTab.jsx`.

## Fuera de alcance

- Color o ícono por categoría.
- Límite de plan sobre cantidad de categorías o de asociaciones.
- Filtro por categoría en Posts/Dashboard.
- Limpieza automática de `category_items` huérfanos al borrar una empresa/persona/término (se evalúa en el plan si es trivial de agregar, no bloquea esta versión).

## Testing

Sin suite de tests automatizados (igual que el resto del repo). Verificación manual: crear categorías desde Settings y desde el formulario de alta, asignar varias a un mismo elemento, renombrar y eliminar una categoría con elementos asociados, y confirmar que las asociaciones se reflejan igual en ambas rutas de creación.
