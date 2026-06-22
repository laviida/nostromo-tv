# Plan: RFC-001 — Librerías dinámicas, Series y Búsqueda avanzada (TV)

> Fuente: `h:\Projects\nostromo\nostromo-orchestrator\rfcs\RFC-001-libraries-series-search-metadata.md` (sección 3.3 + criterios 5).
> Stack: Angular 20 standalone + Signals + PrimeNG + Tailwind + Tizen (1920x1080, D-pad).

---

## 1. Arquitectura general

### 1.1 Cambios de dominio

- Eliminar cualquier referencia a `Library.type` o enum equivalente en el código TV (no existe hoy en `src/app/`, dejar de asumirlo).
- Modelar nuevas entidades en `shared/models/`:
  - `Library` (id, name, path, itemCount, seriesCount, lastScanAt)
  - `Series` (id, libraryId, title, overview, firstAirYear, posterUrl, backdropUrl, logoUrl, genres, rating, seasonCount, episodeCount, metadataStatus)
  - `Season` (id, seriesId, seasonNumber, title, overview, posterUrl, episodeCount, year)
  - `Episode` extiende `MediaItem` con `seasonNumber`, `episodeNumber`, `episodeTitle`, `seriesId`, `seasonId`, `progressSeconds`, `durationSeconds`.
- `MediaItem` (en `core/services/media.service.ts`): añadir `seriesId?`, `seasonId?`, `seasonNumber?`, `episodeNumber?`, `episodeTitle?`, `metadataStatus?`. El campo legado `type: "movie" | "series" | "episode"` se conserva por compatibilidad pero la TV ya no decide layout por librería.

### 1.2 Servicios nuevos / modificados

| Servicio              | Estado         | Responsabilidad                                                                                                                                                                                                                                                                           |
| --------------------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `LibrariesService`    | **nuevo**      | `list()` → `GET /libraries`. Cache en signal compartida para Home.                                                                                                                                                                                                                        |
| `SeriesService`       | **nuevo**      | `list(query)`, `get(id)`, `getSeason(id, seasonNumber)`, `getByLibrary(libraryId, limit)`.                                                                                                                                                                                                |
| `MediaService`        | **modificado** | Añadir `search(filters: MediaSearchParams)` mapeando a `GET /media` con `q`, `year`, `yearFrom`, `yearTo`, `genre`, `type`, `libraryId`, `sort`, `order`, `page`, `pageSize`. Añadir `getByLibrary(libraryId, limit)`. Mantener `getFeatured`, `getContinueWatching`, `getRecentlyAdded`. |
| `PlaybackService`     | **modificado** | Añadir `getFirstUnwatchedEpisode(seriesId)`: pide `series/:id/seasons` y elige el primer episodio con `progress < 0.9` o el primero absoluto.                                                                                                                                             |
| `TvNavigationService` | sin cambios    | Reutilizar `.tv-focusable`, `moveFocus()`, `setFocus()`.                                                                                                                                                                                                                                  |

### 1.3 Mapa de rutas (lazy)

Editar `src/app/app.routes.ts`:

```
/                       → HomeComponent (dinámico por librería)
/browse/:libraryId      → BrowseComponent (refactor: por library, no por tipo)
/search                 → SearchComponent (nuevo)
/series/:id             → SeriesDetailComponent (nuevo, estilo Netflix)
/detail/:id             → DetailComponent (movie detail — se mantiene)
/player/:id             → PlayerComponent
/login                  → LoginComponent
```

Mantener `/browse/movies`, `/browse/series`, `/browse/mylist` como aliases redirigidos a `/` (compat con navbar previo) o reemplazar navbar — ver § 4.

---

## 2. Componentes a crear / editar

> Rutas absolutas. `H:` = `h:\Projects\nostromo\nostromo-tv\`.

### 2.1 Nuevos archivos

| Archivo                                                                       | Tipo                                                  |
| ----------------------------------------------------------------------------- | ----------------------------------------------------- |
| `H:\src\app\shared\models\library.model.ts`                                   | model                                                 |
| `H:\src\app\shared\models\series.model.ts`                                    | model (Series, Season, Episode)                       |
| `H:\src\app\core\services\libraries.service.ts`                               | service                                               |
| `H:\src\app\core\services\series.service.ts`                                  | service                                               |
| `H:\src\app\features\series-detail\series-detail.component.ts`                | component (Netflix-style)                             |
| `H:\src\app\features\series-detail\components\series-hero.component.ts`       | sub-component                                         |
| `H:\src\app\features\series-detail\components\season-selector.component.ts`   | sub-component                                         |
| `H:\src\app\features\series-detail\components\episode-list-item.component.ts` | sub-component                                         |
| `H:\src\app\features\search\search.component.ts`                              | component (búsqueda con float label)                  |
| `H:\src\app\features\home\components\series-card.component.ts`                | tarjeta de serie (póster + título)                    |
| `H:\src\app\features\home\components\library-row.component.ts`                | fila genérica que mezcla movies + series por librería |

### 2.2 Archivos a modificar

| Archivo                                          | Cambios                                                                                                                                                                                                                                                                |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `H:\src\app\app.routes.ts`                       | Añadir `/series/:id`, `/search`. Refactor `/browse/:type` → `/browse/:libraryId` (param renombrado).                                                                                                                                                                   |
| `H:\src\app\layout\tv-navbar.component.ts`       | Reemplazar nav estática por enlaces dinámicos: "Inicio" + un enlace por librería + botón "Buscar" (icono lupa, navega a `/search`).                                                                                                                                    |
| `H:\src\app\features\home\home.component.ts`     | Eliminar lógica de géneros. Cargar `LibrariesService.list()` y por cada librería construir una fila combinando `SeriesService.getByLibrary` + `MediaService.getByLibrary` (películas sueltas, items sin seriesId). Mantener hero + Continue Watching + Recently Added. |
| `H:\src\app\features\browse\browse.component.ts` | Refactor: el param de ruta es `libraryId`. Cargar nombre de librería, items + series de esa librería. Quitar filtro por género estático; mantener grid.                                                                                                                |
| `H:\src\app\features\detail\detail.component.ts` | Si el `MediaItem` tiene `seriesId`, redirigir a `/series/:seriesId`. Si no, comportamiento actual de película.                                                                                                                                                         |
| `H:\src\app\core\services\media.service.ts`      | Añadir `search()`, `getByLibrary()`, extender interfaz `MediaItem`.                                                                                                                                                                                                    |
| `H:\src\app\shared\models\media.model.ts`        | Reexportar nuevos modelos desde `index.ts`.                                                                                                                                                                                                                            |
| `H:\src\app\shared\components\index.ts`          | Exportar nuevos componentes públicos.                                                                                                                                                                                                                                  |
| `H:\package.json`                                | bump minor → `0.3.0`.                                                                                                                                                                                                                                                  |
| `H:\CHANGELOG.md`                                | nueva entrada `[0.3.0]`.                                                                                                                                                                                                                                               |

---

## 3. Series Detail — wireframe textual (estilo Netflix)

```
┌────────────────────────────────────────────────────────────────────────────┐
│ ░░░ BACKDROP (1920x1080, gradient izq→der + abajo→arriba) ░░░             │
│                                                                            │
│ [LOGO o TÍTULO grande]                                                    │
│ 2019 · 4 temporadas · ⭐ 8.4 · Drama · Misterio                            │
│ "Sinopsis truncada a 3 líneas con line-clamp..."                          │
│                                                                            │
│ ┌─────────────────┐  ┌──────────────┐                                     │
│ │ ▶ Reproducir T3E5│  │ + Mi Lista   │   ← foco inicial en "Reproducir"   │
│ └─────────────────┘  └──────────────┘                                     │
└────────────────────────────────────────────────────────────────────────────┘
┌────────────────────────────────────────────────────────────────────────────┐
│ Temporadas:  [T1]  [T2]  [T3 ← activa]  [T4]                              │ ← focusables horizontales
└────────────────────────────────────────────────────────────────────────────┘
┌────────────────────────────────────────────────────────────────────────────┐
│ ╔══╗ 1 · Piloto              45 min    [████░░░░░░░░] 35%                │ ← foco vertical
│ ╔══╗ 2 · El despertar        48 min    [██████████░░] 80%                │
│ ╔══╗ 3 · Caída libre         52 min    [▶ no visto]                       │
│ ...                                                                        │
└────────────────────────────────────────────────────────────────────────────┘
```

### 3.1 Botón "Reproducir"

- Texto dinámico: `Reproducir TxEx` si hay continuación; `Reproducir T1E1` si nada visto.
- Acción: navega a `/player/<episodeId>` resolviendo con `PlaybackService.getFirstUnwatchedEpisode(seriesId)`.

### 3.2 Selector de temporada

- Row horizontal `flex gap-3 overflow-x-auto` con `season-selector` botones `.tv-focusable` 120x80px.
- Cambio de temporada hace `seriesService.getSeason(id, n)` y actualiza la lista de episodios sin recargar el hero.

### 3.3 Lista de episodios

- Vertical `flex flex-col gap-2`. Cada item `.tv-focusable` 100% width, alto 120px (cumple ≥80px).
- Thumbnail 200x120, título, duración, barra de progreso (PrimeNG `p-progressBar` style minimal).
- Enter → `/player/<episodeId>`.

---

## 4. Mapa de navegación D-pad

### 4.1 Series Detail

| Origen             | ↑                                | ↓                  | ←             | →                | Enter                                    | Back             |
| ------------------ | -------------------------------- | ------------------ | ------------- | ---------------- | ---------------------------------------- | ---------------- |
| Botón "Reproducir" | (nada)                           | Selector temporada | (nada)        | Botón "Mi Lista" | Play episodio                            | `history.back()` |
| Botón "Mi Lista"   | (nada)                           | Selector temporada | "Reproducir"  | (nada)           | Toggle                                   | back             |
| Temporada N        | Hero buttons                     | Primer episodio    | Temporada N-1 | Temporada N+1    | Selecciona temporada (refetch episodios) | back             |
| Episodio i         | Episodio i-1 (o selector si i=0) | Episodio i+1       | (nada)        | (nada)           | Play episodio                            | back             |

Implementación: `TvNavigationService.moveFocus()` ya hace cálculo espacial sobre `.tv-focusable`. No requiere mapa manual, solo asegurar `tabindex="0"` y clase en cada elemento. `setFocus()` en `ngAfterViewInit` sobre botón "Reproducir".

### 4.2 Home

| Origen            | ↑                  | ↓                   | ←        | →               | Enter                | Back                         |
| ----------------- | ------------------ | ------------------- | -------- | --------------- | -------------------- | ---------------------------- |
| Card en fila      | Card fila anterior | Card fila siguiente | Card izq | Card der        | Navega detalle/serie | Salir app (deja al SO Tizen) |
| Hero "Reproducir" | (nada)             | Primera card        | (nada)   | Hero "Más info" | Play                 | Salir                        |

### 4.3 Search

| Origen          | ↑                      | ↓              | ←        | →        | Enter   | Back |
| --------------- | ---------------------- | -------------- | -------- | -------- | ------- | ---- |
| Input búsqueda  | (nada)                 | Filtro año     | (nada)   | (nada)   | Submit  | back |
| Chip año/género | Input                  | Resultados     | Chip izq | Chip der | Toggle  | back |
| Card resultado  | Card fila prev / chips | Card fila next | Card izq | Card der | Navegar | back |

---

## 5. Home dinámico — algoritmo de carga

```ts
ngOnInit():
  libraries$ = librariesService.list()
  for each library in libraries:
    items$  = mediaService.getByLibrary(library.id, { limit: 20, excludeEpisodes: true })
    series$ = seriesService.getByLibrary(library.id, { limit: 20 })
    forkJoin([items$, series$]).subscribe(([items, series]) => {
      // ordenar por addedAt desc combinado, deduplicar películas que ya forman parte de una serie
      libraryRows.update(rows => [...rows, { library, entries: mergeAndSort(items, series) }])
    })
```

- Cada entrada de fila es un discriminated union `{ kind: 'movie', item: MediaItem } | { kind: 'series', series: Series }`.
- `LibraryRowComponent` renderiza `MediaCardComponent` para movies y `SeriesCardComponent` para series.
- `SeriesCardComponent.click` → `/series/:id`.
- `MediaCardComponent.click` → `/detail/:id` (sin cambios).

Si el endpoint `?excludeEpisodes=true` no existe en backend, filtrar cliente-side: descartar items con `seriesId != null`.

Hero sigue usando `mediaService.getFeatured()` (asume backend mezcla series y películas). Si el item destacado tiene `seriesId` → botón "Más info" abre `/series/:seriesId`.

---

## 6. Búsqueda (nueva pantalla `/search`)

### 6.1 Layout

```
┌────────── tv-safe-area ──────────┐
│ [pi pi-search]                   │
│ ┌──────────────────────────────┐ │
│ │ p-floatlabel variant="on"    │ │
│ │   input pInputText fluid     │ │  ← foco inicial, teclado virtual Tizen
│ │   label: "Buscar..."         │ │
│ └──────────────────────────────┘ │
│                                  │
│ Año:   [Todos] [2026][2025]...   │ ← chips focusables
│ Género: [Acción][Drama]...        │
│ Tipo:  [Todo][Películas][Series]  │
│                                  │
│ ── Resultados ──                  │
│ grid 6 columnas de tarjetas      │
└──────────────────────────────────┘
```

### 6.2 Lógica

- `debounceTime(300)` sobre el `valueChanges` del input.
- Llama `mediaService.search({ q, year, genre, type })` y, si `type === 'series'`, también `seriesService.list({ q, ... })`.
- Mezcla resultados etiquetando origen para render correcto.
- Persistir query en query params para soportar back.

### 6.3 Imports

```ts
import { FloatLabelModule } from "primeng/floatlabel";
import { InputTextModule } from "primeng/inputtext";
```

---

## 7. Tema y estilos

- Mantener tokens existentes `nostromo-bg`, `nostromo-primary`, `nostromo-text`, `--tv-safe-x/y`.
- Series card: aspect 2/3, ancho 185px (igual que movie card) para coherencia.
- Outline de focus existente en `.tv-focusable` (styles `_tv.css`) — no tocar.
- Todos los elementos focusables ≥ 80x80px (verificado: media-card 185x≈277, episode-row 100%x120, season chip 120x80, search chips 100x60 → **subir a 100x80**).

---

## 8. Compatibilidad backend (asunciones RFC)

| Endpoint                                                       | Asunción                                |
| -------------------------------------------------------------- | --------------------------------------- |
| `GET /libraries`                                               | array `Library[]` sin `type`.           |
| `GET /media?libraryId=&type=movie&page=`                       | paginado clásico.                       |
| `GET /series?libraryId=&page=`                                 | paginado de Series.                     |
| `GET /series/:id`                                              | incluye `seasons[]` con `episodeCount`. |
| `GET /series/:id/seasons/:n`                                   | incluye `episodes[]` (MediaItem).       |
| `GET /media/featured`, `/continue-watching`, `/recently-added` | sin cambios.                            |

Si el backend devuelve nombres distintos al integrar, el implementer documenta el desajuste al final del CHANGELOG bajo sección `### Notes`.

---

## 9. Tests / verificación

- Build: `npm run build` debe pasar sin errores TS.
- Lint: `npm run lint` limpio.
- Manual smoke (no se ejecuta pero documentado): cargar `/`, navegar a `/series/:id`, cambiar temporada, reproducir episodio, volver con Back, buscar "eu" en `/search`.
- No se requieren tests unitarios nuevos (no hay infraestructura Jasmine activa para esto en el RFC).

---

## 10. Orden de implementación

1. Models + servicios (`library.model.ts`, `series.model.ts`, `libraries.service.ts`, `series.service.ts`, extender `media.service.ts`).
2. Rutas y navbar dinámica.
3. Home dinámico + `LibraryRowComponent` + `SeriesCardComponent`.
4. Refactor Browse (por librería).
5. Series Detail (hero + selector + lista episodios).
6. Search.
7. `DetailComponent` redirección si `seriesId`.
8. Bump version + CHANGELOG.
9. `npm run build` + `npm run lint`.

---

## 11. Paquetes

Ninguno nuevo. Ya están `primeng`, `primeicons`, `@angular/forms`, `rxjs`.
