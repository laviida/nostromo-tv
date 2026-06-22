# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/).

## [0.5.0] - 2026-05-29

### Added

- Reproductor de vídeo refactorizado con arquitectura de **backends intercambiables** (`VideoBackend`):
  - `HtmlVideoBackend` (navegador / fallback) que crea el `<video>` dinámicamente y mapea `MediaError` → `PlayerError`.
  - `TizenAvPlayBackend` que solo se instancia cuando `window.tizen.tvinputdevice` **y** `window.webapis.avplay` están presentes (envuelve `avplay.open/prepareAsync/setListener/setDisplayRect`).
  - `createVideoBackend()` factory con detección estricta de entorno Tizen.
- `PlayerService` (scoped al componente) con estado en signals (`status`, `currentTime`, `duration`, `bufferedPercent`, `volume`, `muted`, `error`, `mediaItem`, `paused`), reporte de progreso cada 10 s y al destruir, restauración del `startAt` desde `PlaybackService.getProgress()`.
- Tipos `PlayerStatus`, `PlayerError`, `PlayerSnapshot` en `player.types.ts`.
- Componentes nuevos `PlayerLoadingComponent` y `PlayerErrorComponent` (focusables ≥ 80×80, auto-focus en "Volver", botón "Reintentar").
- `PlayerControlsComponent` extendido con botones ±10 s / ±30 s, control de volumen ±0.05, mute toggle e indicador de volumen — todos focusables ≥ 80×80, D-pad ready.
- `StreamingService.getStreamUrl()` ahora añade `?token=<JWT>` (el backend 0.6.0 acepta JWT por query) y soporta `profile: "original" | "720p" | "1080p" | "4k"`.
- `AuthService.getToken()` público para que `StreamingService` componga la URL firmada.
- Atajos de teclado en el player: `+`/`-` volumen, `m` mute, además del mapeo existente (D-pad, Enter, Media Play/Pause/Stop/FF/RW, BACK 10009).

### Changed

- `SeriesService` migrado al endpoint unificado `GET /media?type=series` (el legacy `/series` está deprecated desde API 0.6.0). `list()`, `get()`, `getByLibrary()` mapean `MediaItem` → `Series`; `getSeason()` usa `GET /media/:id/seasons/:n`. Se respeta el cap `limit ≤ 200` del backend.
- `PlayerComponent` reescrito: delega todo el estado/IO en `PlayerService`, migrado de `@HostListener` a `host: { '(window:keydown)': 'onKey($event)' }` (el decorador estaba prohibido por las instrucciones del proyecto). Sin `cursor-none` global ni `(click)` directo sobre `<video>`.
- Navegación del catálogo: `MediaCardComponent` y `FeaturedRowComponent` ahora navegan directamente a `/player/:mediaId` para items reproducibles (movie/episode/unknown). Series siguen yendo a `/series/:id` (selector de episodio queda como fase 2).

### Fixed

- **Bug `NotSupportedError: The element has no supported sources`** en el `<video>`: el elemento HTML5 no enviaba `Authorization: Bearer …`, por lo que la API respondía 401 y el navegador reportaba "no supported sources". Resuelto pasando el JWT por `?token=` (soportado por la API 0.6.0 tanto vía header como query).
- **Bug `Unable to add filesystem: <illegal path>`**: causado por intentar inicializar `webapis.avplay` en el navegador (cuando alguna extensión/polyfill exponía `webapis` parcialmente). Resuelto con detección estricta `tizen + tizen.tvinputdevice + webapis.avplay` en el factory + validación de URL absoluta `http(s)://` antes de invocar `avplay.open()`.
- **Bug `limit must not be greater than 50` al listar series** (`GET /series?libraryId=…&limit=100` devolvía 400 porque el endpoint legacy estaba capado a 50). Migrado a `GET /media?type=series&libraryId=…&limit=100` (cap actual 200).

### Notes

- El mensaje "A listener indicated an asynchronous response… message channel closed" observado en DevTools proviene de una extensión Chrome ajena al proyecto y se descarta.
- Para series, el reproductor recibe un `mediaId` (movie / episode / unknown). La resolución automática "primer episodio no visto" se delega a la pantalla `/series/:id` (ya existente vía `PlaybackService.getFirstUnwatchedEpisode`); el reproductor no acopla `SeriesService`.
- Refresh automático de JWT en mitad de reproducción queda como fase 2 (TODO documentado en el plan).

## [0.4.0] - 2026-05-29

### Added

- `FeaturedRowComponent` — nueva row principal estilo Netflix con poster grande del item enfocado (izquierda), cards horizontales scrollables (derecha) y metadata del item seleccionado debajo (géneros, año, rating, sinopsis).

### Changed

- `HomeComponent` rediseñado: reemplazado hero-banner fullscreen (85vh) por layout compacto con `FeaturedRowComponent`. Ahora pasa todos los items destacados en vez de solo el primero.

### Removed

- `HeroBannerComponent` — eliminado, reemplazado por el nuevo layout de featured-row integrado.

## [0.3.0] - 2026-05-29

### Added

- `LibrariesService` con caché en signal y `list()` contra `GET /libraries`.
- `SeriesService` con `list`, `get`, `getSeason`, `getByLibrary` contra `GET /series` y `GET /series/:id/seasons/:n`.
- `MediaService.search(filters)` para búsqueda multi-criterio (`q`, `year`, `genre`, `type`, `libraryId`, `sort`, `order`, paginado).
- `MediaService.getByLibrary(libraryId, opts)` para Home dinámico y Browse.
- `PlaybackService.getFirstUnwatchedEpisode(seriesId)` que resuelve el siguiente episodio a reproducir recorriendo temporadas.
- Modelos compartidos: `Library`, `Series`, `Season`, `Episode`, `MetadataStatus` en `shared/models/`.
- Pantalla `SeriesDetailComponent` estilo Netflix con hero full-screen + selector de temporada + lista de episodios con progreso (`series-hero`, `season-selector`, `episode-list-item`).
- Pantalla `SearchComponent` con float label (`p-floatlabel variant="on" + fluid`), debounce 300ms, chips de año/género/tipo focusables y grid de resultados mezclados (movies + series). Persiste `q` en query params.
- Componentes `SeriesCardComponent` y `LibraryRowComponent` para Home dinámico.
- Rutas `/series/:id` y `/search` (lazy loaded).

### Changed

- `HomeComponent` ahora carga librerías reales vía `LibrariesService` y construye una fila por librería mezclando movies (sin `seriesId`) + series. Se elimina la carga por géneros.
- `BrowseComponent` refactorizado: el parámetro de ruta es `libraryId` (antes `type`). Muestra series + películas de una librería en grid.
- `tv-navbar.component.ts`: enlaces dinámicos a partir de `LibrariesService.list()` (signal) + botón "Buscar" → `/search`. Se conserva "Inicio".
- `DetailComponent`: si el `MediaItem` tiene `seriesId`, redirige a `/series/:seriesId` con `replaceUrl: true`.
- Interfaz `MediaItem` extendida con `seriesId`, `seasonId`, `seasonNumber`, `episodeNumber`, `episodeTitle`, `metadataStatus`.
- Migración del decorador `@HostListener` a `host: { '(window:keydown)': '...' }` en `DetailComponent` (componente modificado).

### Removed

- Cualquier asunción de `Library.type` en el cliente TV. La TV no decide layout por tipo de librería; el contrato `Library` ya no incluye `type`.
- Rutas `/browse/movies`, `/browse/series`, `/browse/mylist` (sustituidas por `/browse/:libraryId`).
- Lógica de Home basada en géneros (`getGenres()` + `getByGenre()`); el endpoint sigue disponible en el servicio pero ya no se consume desde Home.

### Notes

- Contratos backend asumidos según RFC-001: `GET /libraries` sin `type`, `GET /series` paginado, `GET /series/:id` con `seasons[]`, `GET /series/:id/seasons/:n` con `episodes[]`. Si la API real responde con estructuras distintas habrá que ajustar los servicios `LibrariesService` / `SeriesService`.
- `PlaybackService.getFirstUnwatchedEpisode` calcula el progreso a partir de `Episode.progressSeconds` / `Episode.durationSeconds` devueltos por `/series/:id/seasons/:n`. Si el backend no incluye `progressSeconds` por episodio, el método siempre devolverá el primer episodio (T1E1).

## [0.2.0] - 2026-05-27

### Added

- Auth service with JWT token management
- Login component with functional form (D-pad optimized)
- Auth guard protecting all routes except login
- Token persistence in localStorage

## [0.1.0] - 2026-05-20

### Added

- Initial project scaffolding (Angular 20, PrimeNG, Tailwind)
- Home, Browse, Player screens (stubs)
- TV navigation service with D-pad support
- Auth interceptor for Bearer token injection
- Samsung Tizen deployment scripts
