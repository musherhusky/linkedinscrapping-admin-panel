# Editar Empresas/Personas/Términos — Diseño

Fecha: 2026-08-05
Estado: Aprobado (pendiente de revisión del spec por el usuario)
Repo: linkedinscrapping-admin-panel (admin panel; React + Vite + Supabase, deploy en Vercel)

## Objetivo

Hoy, una vez creada una Empresa/Persona/Término, sus campos (nombre, URL o texto del término) y sus categorías asignadas son inmutables — la única forma de cambiarlos es borrar el registro y volver a crearlo. Esto se señaló explícitamente como limitación al cerrar la feature de Categorías (categorías "write-once"). Este spec agrega edición completa: campos base + categorías asignadas.

## Alcance

- Editable: nombre y URL (Empresas/Personas), texto del término (Términos), y las categorías asignadas.
- No editable / fuera de alcance: el toggle Activa/Inactiva (ya existe, sin cambios) y el modo de importación en bloque (sigue siendo exclusivo del alta).
- Se implementa en las dos ramas activas (`develop`/v1 y `v2`/preview), siguiendo las convenciones propias de cada una, y `develop` se mergea a `main` como en las features anteriores.
- Sin cambios de esquema — es un `UPDATE` sobre `target_companies`/`target_people`/`target_search_terms`, más un diff de inserts/deletes sobre `category_items` (ya existente, de la feature de Categorías).

## Patrón de UI

Cada fila obtiene un ícono de lápiz (mismo ícono ya usado para renombrar en `CategoriasTab.jsx`/`ListasTab.jsx`), junto al botón Eliminar existente. Al hacer clic:

1. Se consulta `category_items` filtrado por `item_id`/`item_type` de esa fila para obtener sus `category_id` actuales.
2. Se abre el mismo panel que hoy usa "+ Agregar", precargado con el nombre/URL (o término) de la fila y las categorías actuales ya marcadas en `CategoryMultiSelect`.
3. El botón de submit cambia su texto a "Guardar cambios".
4. En Empresas/Personas, el selector de modo "Una empresa / Importar en bloque" se oculta mientras se edita — solo aplica al alta.
5. "Cancelar" limpia el estado de edición (vuelve el formulario a modo alta normal, campos vacíos).

Se implementa reutilizando el estado y JSX del formulario de alta existente, agregando un estado `editingItem` (el registro completo siendo editado, o `null` si se está en modo alta) que determina: los valores iniciales del formulario, el texto del botón, y si el submit hace `INSERT` o `UPDATE`.

## Detalles técnicos del guardado

- **Validación de duplicados** (URL/término ya existe en la lista): se excluye el propio registro editado de esa comprobación — hoy el chequeo compara contra todos los ítems cargados; en modo edición debe ignorar el ítem con el mismo `id`.
- **Límite de plan (solo `v2`):** el chequeo `atLimit` que bloquea el alta cuando se alcanza `max_urls` no debe aplicar al editar un registro ya activo — no se está sumando un slot nuevo, solo modificando uno existente.
- **Diff de categorías al guardar:** se comparan los `category_id` seleccionados en el formulario contra los que el registro ya tenía al abrir edición. Se insertan solo los agregados y se eliminan solo los quitados (dos llamadas separadas a `category_items`, las categorías sin cambios no se tocan).
- **Después de guardar:** se recarga la lista completa (mismo `loadCompanies`/`loadPeople`/`loadTerms` que ya se llama tras el alta), lo que también refresca los tags de categoría visibles bajo cada fila con los datos actualizados.

## Testing

Sin suite de tests automatizados (igual que el resto del repo). Verificación manual: editar nombre/URL de un registro existente y confirmar que se refleja en la lista; editar solo las categorías (agregar una, quitar otra) y confirmar que los tags se actualizan correctamente; intentar editar la URL a una que ya usa otro registro y confirmar que el error de duplicado sigue funcionando pero no se dispara al no cambiar la URL; en `v2`, con un plan en el límite, confirmar que editar (sin agregar URLs nuevas) funciona sin el bloqueo de `atLimit`.
