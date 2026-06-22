# Plan: Reproductor de vídeo (Nostromo TV)

> Plan dirigido al **Implementer**. No incluye código, solo decisiones, contratos y pasos.
> Stack: Angular 20 + PrimeNG + Tailwind + Tizen. Standalone, signals, `inject()`, OnPush, sin `any`.

---

## 1. Diagnóstico del estado actual

### Lo que existe

- Ruta `/player/:id` → `features/player/player.component.ts`.
- `StreamingService.getStreamUrl(mediaId)` → devuelve `${apiUrl}/stream/${mediaId}` (sin token).
- `PlaybackService.reportProgress()` ya implementado.
- Endpoint backend: `GET /stream/:mediaId` con soporte Range (HTTP 206) y `GET /stream/:mediaId/transcode/:profile`.
- `authInterceptor` añade `Authorization: Bearer …` solo a peticiones HTTP de Angular (no a `<video src>`).
- `TvNavigationService` con enum `TizenKey` y `registerKeys()`.

### Causas raíz del bug actual

1. **`NotSupportedError: The element has no supported sources`** → el `<video>` carga `http://localhost:3000/stream/<id>` sin `Authorization`. Si el endpoint requiere JWT (global guard), responde 401/403; el elemento `<video>` no puede leer el cuerpo y reporta "no supported sources". Aunque hoy el controller no muestra `@UseGuards`, lo más probable es que haya un guard global. **Hay que enviar el token en la URL (query param `?token=…`)** o pedir al backend un endpoint de "ticket de streaming" firmado.
2. **`Unable to add filesystem: <illegal path>`** → llega del intento de inicializar `webapis.avplay` con una ruta inválida (o desde una polyfill/extensión cuando `tizen` no existe). En navegador NO se debe instanciar AVPlay. Hay que **detectar entorno** antes de tocar `webapis`.
3. **Mensaje del "listener async / message channel closed"** → ruido de una extensión del navegador (Chrome). No es nuestro. Documentar y descartar.
4. **`@HostListener` en `player.component.ts`** → viola las instrucciones del proyecto. Migrar a `host: { '(window:keydown)': '…' }` o registrar listener manual en `ngOnInit` con `Renderer2` / `DestroyRef`.
5. **`<video (click)="togglePlayPause()">` + `cursor-none`** → en TV no hay mouse; mantener click solo como fallback dev.
6. **API unificada (`/series` deprecado a favor de `/media`)** → el reproductor recibe `mediaId` y obtiene metadata con `MediaService.getById(id)`. No hay que llamar `/series` desde el reproductor.

---

## 2. Estructura de archivos

```
src/app/
├── core/
│   └── services/
│       └── streaming.service.ts                    [MODIFICAR]
└── features/
    └── player/
        ├── player.component.ts                     [REESCRIBIR]
        ├── player.types.ts                         [CREAR]
        ├── services/
        │   └── player.service.ts                   [CREAR]
        ├── backends/
        │   ├── video-backend.ts                    [CREAR] (interfaz + tipos)
        │   ├── html-video.backend.ts               [CREAR]
        │   ├── tizen-avplay.backend.ts             [CREAR]
        │   └── video-backend.factory.ts            [CREAR]
        └── components/
            ├── player-controls.component.ts        [MODIFICAR – añadir botones ±10 / ±30 / volumen]
            ├── player-info.component.ts            [mantener]
            ├── player-error.component.ts           [CREAR]
            └── player-loading.component.ts         [CREAR]
```

Ruta existente (`app.routes.ts`): mantener `path: 'player/:id'` (renombrar a `:mediaId` opcional; el Implementer puede dejar `:id` para no romper navegación). El requisito menciona `/player/:mediaId` — aceptable cualquiera siempre que sea consistente.

---

## 3. Contratos TypeScript

### 3.1 `player.types.ts`

```ts
export type PlayerStatus = "idle" | "loading" | "ready" | "playing" | "paused" | "seeking" | "ended" | "error";

export interface PlayerError {
  code: "STREAM_URL_FAILED" | "MEDIA_NOT_SUPPORTED" | "NETWORK" | "DECODE" | "BACKEND_UNAVAILABLE" | "UNKNOWN";
  message: string;
  cause?: unknown;
}

export interface PlayerSnapshot {
  status: PlayerStatus;
  currentTime: number; // segundos
  duration: number; // segundos (0 si desconocido)
  bufferedPercent: number; // 0..100
  volume: number; // 0..1
  muted: boolean;
  error: PlayerError | null;
}
```

### 3.2 `backends/video-backend.ts`

```ts
export interface VideoBackendEvents {
  onTimeUpdate(currentTime: number): void;
  onDurationChange(duration: number): void;
  onBuffered(percent: number): void;
  onStatus(status: PlayerStatus): void;
  onError(error: PlayerError): void;
  onEnded(): void;
}

export interface VideoBackend {
  readonly name: "html" | "tizen-avplay";
  attach(host: HTMLElement, events: VideoBackendEvents): void;
  load(url: string, startAt?: number): Promise<void>;
  play(): Promise<void>;
  pause(): void;
  seekTo(seconds: number): void;
  seekRelative(deltaSeconds: number): void;
  setVolume(volume: number): void; // 0..1
  setMuted(muted: boolean): void;
  destroy(): void;
}
```

### 3.3 `backends/video-backend.factory.ts`

```ts
export function createVideoBackend(): VideoBackend;
// Detección:
//   const w = window as unknown as { webapis?: { avplay?: unknown }, tizen?: unknown };
//   const isTizen = !!w.tizen && !!w.webapis?.avplay;
//   return isTizen ? new TizenAvPlayBackend() : new HtmlVideoBackend();
```

> Importante: NO llamar a `webapis.avplay.*` en el constructor de `HtmlVideoBackend`, ni siquiera por error. El `TizenAvPlayBackend` solo debe instanciar AVPlay dentro de `load()` y solo si `webapis.avplay` está presente.

### 3.4 `services/player.service.ts`

```ts
@Injectable({ providedIn: "root" })
export class PlayerService {
  // Estado expuesto como signals readonly
  readonly status: Signal<PlayerStatus>;
  readonly currentTime: Signal<number>;
  readonly duration: Signal<number>;
  readonly bufferedPercent: Signal<number>;
  readonly volume: Signal<number>;
  readonly muted: Signal<boolean>;
  readonly error: Signal<PlayerError | null>;
  readonly mediaItem: Signal<MediaItem | null>;
  readonly paused: Signal<boolean>; // computed: status === 'paused' || 'ended' || 'idle'

  /** Asocia un host DOM (div contenedor) y prepara el backend. Idempotente. */
  attach(host: HTMLElement): void;

  /** Carga un mediaId: fetch metadata + URL streaming + posición previa. */
  loadMedia(mediaId: string): Promise<void>;

  togglePlayPause(): void;
  play(): Promise<void>;
  pause(): void;
  seekTo(seconds: number): void;
  seekRelative(delta: number): void; // ±10 / ±30
  setVolume(v: number): void;
  toggleMute(): void;

  /** Reporta progreso a la API. Llamado por interval cada 10s y en stop/pause/exit. */
  reportProgressNow(): void;

  /** Libera backend, cancela intervals, hace último report. */
  dispose(): void;
}
```

Implementación interna:

- Crea backend con `createVideoBackend()` y lo cachea.
- `loadMedia(id)`:
  1. `mediaService.getById(id)` → `mediaItem`.
  2. Opcional: `playbackService.getProgress(id)` (catch → 0).
  3. `streamingService.getStreamUrl(id)` con token en query.
  4. `backend.load(url, startAt)`.
- Mantiene timer de progreso (10 s) usando `setInterval`, cancelado en `dispose()`.
- Usa `DestroyRef` para auto-dispose si se inyecta desde el componente.

### 3.5 `streaming.service.ts` (modificación)

```ts
getStreamUrl(mediaId: string, opts?: { profile?: TranscodeProfile }): string;
// Construye URL absoluta incluyendo `?token=<JWT>` leído de localStorage.
// Si opts.profile y profile !== 'original' → usar /stream/:id/transcode/:profile.
// Si no hay token, devuelve URL sin token (el backend devolverá 401 → PlayerService mostrará error).
```

> Contrato con backend: el guard JWT debe aceptar token vía query (`?token=`). Si NO se acepta hoy, **el Implementer debe abrir un ticket en `nostromo-api` y, mientras tanto, dejar la URL con `?token=` para que cuando se habilite funcione sin cambios en TV**. Documentarlo en el commit.

---

## 4. Diagrama de estados

```mermaid
stateDiagram-v2
  [*] --> idle
  idle --> loading: loadMedia()
  loading --> ready: backend metadata loaded
  loading --> error: fetch/url/backend failed
  ready --> playing: play()
  playing --> paused: pause()
  paused --> playing: play()
  playing --> seeking: seekTo()
  paused --> seeking: seekTo()
  seeking --> playing: seek complete (was playing)
  seeking --> paused: seek complete (was paused)
  playing --> ended: video ended
  ended --> playing: replay (seekTo 0 + play)
  error --> loading: retry()
  ended --> [*]: exit
  paused --> [*]: exit (BACK)
  error --> [*]: exit (BACK)
```

---

## 5. Mapeo de teclas (D-pad + Tizen Media Keys)

| Tecla / keyCode                | Acción                              |
| ------------------------------ | ----------------------------------- |
| `Enter` (13) / `Space`         | Toggle play/pause                   |
| `ArrowLeft` (37)               | `seekRelative(-10)` + mostrar HUD   |
| `ArrowRight` (39)              | `seekRelative(+10)` + mostrar HUD   |
| `ArrowUp` (38)                 | Mostrar overlay info                |
| `ArrowDown` (40)               | Mostrar HUD controles               |
| `Escape` (27) / `BACK` (10009) | `exit()` → última ruta del catálogo |
| `MediaPlay` (415)              | `play()`                            |
| `MediaPause` (19)              | `pause()`                           |
| `MediaStop` (413)              | `pause()` + `exit()`                |
| `MediaFastForward` (417)       | `seekRelative(+30)`                 |
| `MediaRewind` (412)            | `seekRelative(-30)`                 |
| `+` / `-` (opcional)           | Volumen ±0.05                       |

Registrar media keys en `ngOnInit` del `PlayerComponent` via `TvNavigationService.registerKeys()`.
Listener global con `host: { '(window:keydown)': 'onKey($event)' }`. **No** usar `@HostListener`.

---

## 6. Estrategia de URL de streaming

### Decisión

- Endpoint actual: `GET /stream/:mediaId` (soporta Range 206).
- El `<video>` y AVPlay **no envían `Authorization`**. Se usa **token en query string**: `…/stream/<id>?token=<JWT>`.
- Si el backend aún no acepta token en query, el Implementer:
  1. Mantiene la TV preparada para enviar `?token=`.
  2. Notifica al equipo de backend para añadir soporte (extender `JwtAuthGuard` para aceptar `request.query.token`).
- **Refresh de token**: el JWT puede expirar a mitad de reproducción → al detectar `error.code === 'NETWORK'` con status oculto, intentar `auth.service` refresh y rehacer `backend.load(url, currentTime)` (fase 2 — documentar, no obligatorio en fase 1).

### Selección de perfil

- Fase 1: siempre `original` (Range directo).
- Fase 2: detectar codec del `MediaItem.videoCodec` y, si no es `h264`/`aac`, usar transcode `1080p`.

---

## 7. Evitar el error "filesystem: <illegal path>"

1. **No instanciar AVPlay en navegador.** El factory devuelve `HtmlVideoBackend` salvo que `window.tizen && window.webapis?.avplay` existan.
2. **Validar URL antes de pasarla a AVPlay**: debe empezar por `http://` o `https://`. Rechazar cualquier valor falsy o ruta relativa con `PlayerError { code: 'STREAM_URL_FAILED' }`.
3. **Polyfill check**: si en dev se detecta `window.webapis` por alguna extensión rara, exigir además `window.tizen.tvinputdevice`.
4. **Try/catch** alrededor de `webapis.avplay.open(url)` y `webapis.avplay.prepare()`; cualquier excepción → `PlayerError`.

---

## 8. Manejo de errores y UX

| Evento                                                | Código                | UX                                                         |
| ----------------------------------------------------- | --------------------- | ---------------------------------------------------------- |
| Fallo `mediaService.getById()`                        | `STREAM_URL_FAILED`   | Pantalla error "No se pudo cargar el medio" + botón Volver |
| Fallo construcción URL (sin token)                    | `STREAM_URL_FAILED`   | Mensaje + Volver + log                                     |
| `<video>` dispara `error` con `MediaError.code === 4` | `MEDIA_NOT_SUPPORTED` | "Formato no soportado en este reproductor" + Volver        |
| `MediaError.code === 2`                               | `NETWORK`             | "Error de red" + botón Reintentar                          |
| `MediaError.code === 3`                               | `DECODE`              | "Error al decodificar" + Volver                            |
| AVPlay no disponible en supuesto Tizen                | `BACKEND_UNAVAILABLE` | "Reproductor no disponible en este dispositivo" + Volver   |
| Excepción AVPlay                                      | `UNKNOWN`             | Mensaje genérico + Volver                                  |

Componente `player-error.component.ts`:

- Recibe `error: PlayerError` y emite `retry` / `exit`.
- Layout: full screen, fondo `bg-black/90`, icono `pi pi-exclamation-triangle`, texto grande (≥ 1.5rem), 2 botones `.tv-focusable` (≥ 80x80) PrimeNG `p-button`.
- Auto-focus en "Volver".

Componente `player-loading.component.ts`:

- Spinner PrimeNG (`p-progressSpinner`) centrado + título del media.
- Visible cuando `status === 'loading'`.

Logging:

- Usar `console.error` con prefijo `[Player]` y objeto `{ code, message, cause, mediaId }`.
- En fase 2, enviar a endpoint `/diagnostics` (no implementar ahora).

---

## 9. Adaptaciones del catálogo (NO implementar, solo documentar)

El Implementer debe **dejar nota** en el plan/commit, no tocar estos archivos en esta fase salvo que el card ya navegue a otra parte:

- Cualquier card en `features/home`, `features/browse`, `features/search` debe disparar:
  ```
  router.navigate(['/player', mediaItem.id])
  ```
  sin discriminar `type`. Si el item es `series`, fase 1: redirigir a `/series/:id` (selector de episodio). Fase 2: el `PlayerService` resolverá `getFirstUnwatchedEpisode()` y redirigirá al `mediaId` del episodio.
- `series-detail.component`: el botón "Reproducir" del episodio ya debería navegar a `/player/<episode.mediaId>` — verificar.

---

## 10. Pasos ordenados para el Implementer

### Paso 1 — Tipos y backend abstracto

- **Crear** `features/player/player.types.ts` con `PlayerStatus`, `PlayerError`, `PlayerSnapshot`.
- **Crear** `features/player/backends/video-backend.ts` con `VideoBackend` + `VideoBackendEvents`.

### Paso 2 — Backend HTML5

- **Crear** `html-video.backend.ts`:
  - Crea `<video>` dentro del host (o reutiliza uno existente).
  - Atributos: `playsinline`, `preload="auto"`, `crossorigin="anonymous"` (NO, porque token en query → omitir crossorigin para evitar CORS preflight).
  - Listeners: `loadedmetadata`, `timeupdate`, `progress`, `waiting`, `playing`, `pause`, `seeking`, `seeked`, `ended`, `error`.
  - Mapear `video.error.code` → `PlayerError`.

### Paso 3 — Backend Tizen

- **Crear** `tizen-avplay.backend.ts`:
  - `attach`: guarda host (un `<object id="av-player" type="application/avplayer">` se inyecta).
  - `load(url, startAt)`:
    1. Valida URL.
    2. `webapis.avplay.open(url)`.
    3. `setListener({ onbufferingstart, onbufferingcomplete, onbufferingprogress, oncurrentplaytime, onstreamcompleted, onerror, onevent })`.
    4. `webapis.avplay.setDisplayRect(0, 0, 1920, 1080)`.
    5. `prepareAsync(success, error)` → al success `play()` + `seekTo(startAt)`.
  - Todos los métodos en try/catch.
  - Sin usar `any`: tipar con `interface TizenAvPlay { … }` mínima.

### Paso 4 — Factory

- **Crear** `video-backend.factory.ts` con la lógica de detección (ver §3.3).

### Paso 5 — Streaming service

- **Modificar** `core/services/streaming.service.ts`:
  - Inyectar `AuthService` (o leer `localStorage` directamente con helper).
  - `getStreamUrl(mediaId, opts?)` → añade `?token=<jwt>` y respeta `profile`.

### Paso 6 — PlayerService

- **Crear** `features/player/services/player.service.ts` siguiendo §3.4.
- Estado con `signal()` privados y getters `readonly` mediante `.asReadonly()` o `computed`.
- Métodos delegan al backend; mantienen sincronizado el estado.
- Interval de progreso (10 s) usa `inject(DestroyRef)` para autocleanup.

### Paso 7 — Componentes de UI auxiliares

- **Crear** `player-loading.component.ts` y `player-error.component.ts`.
- **Modificar** `player-controls.component.ts`:
  - Añadir botones: `rewind30` (`pi-backward`), `rewind10`, `play/pause`, `forward10`, `forward30` (`pi-forward`), volumen (`pi-volume-up`/`down`/`off`).
  - Todos con clase `.tv-focusable`, ≥ 80x80 px, `tabindex="0"`.
  - Inputs nuevos: `volume`, `muted`. Outputs nuevos: `rewind10`, `forward10`, `rewind30`, `forward30`, `volumeUp`, `volumeDown`, `toggleMute`.

### Paso 8 — PlayerComponent (reescritura)

- **Reescribir** `features/player/player.component.ts`:
  - Elimina `@HostListener`. Usar `host: { '(window:keydown)': 'onKey($event)' }`.
  - Elimina la lógica directa de `<video>` y delega TODO en `PlayerService`.
  - Plantilla:
    ```
    <div class="w-full h-full bg-black relative tv-safe-area" #host>
      @if (status() === 'loading') { <app-player-loading [title]="title()" /> }
      @if (status() === 'error')   { <app-player-error  [error]="error()!" (retry)="retry()" (exit)="exit()" /> }
      <app-player-controls … [visible]="controlsVisible()" />
      <app-player-info … [visible]="infoVisible()" />
    </div>
    ```
  - `ngOnInit`: `tvNav.registerKeys()`, `playerService.attach(hostEl)`, `playerService.loadMedia(id)`.
  - `ngOnDestroy`: `playerService.dispose()`.
  - Sin `(click)` en `<video>` (no aplica) — el host div puede tener `(click)="togglePlayPause()"` opcional dev.
  - `cursor-none` solo cuando `isTizen()`.

### Paso 9 — Smoke tests manuales (checklist)

- [ ] En navegador con backend corriendo: cargar `/player/<mediaId>` → vídeo se reproduce.
- [ ] Token en query funciona (verificar `Network` tab).
- [ ] BACK vuelve al catálogo / detail.
- [ ] Sin AVPlay en navegador (no aparece `filesystem: <illegal path>`).
- [ ] D-pad: ←/→ saltan 10 s, ↑ muestra info.
- [ ] Pausa y exit reportan progreso (`POST /playback/progress`).
- [ ] Error en mediaId inválido: pantalla de error legible.

### Paso 10 — Tests unitarios mínimos

- `player.service.spec.ts`: estados (loading→ready→playing→paused→ended), gestión de error, llamada a `reportProgress` al `dispose`.
- `video-backend.factory.spec.ts`: devuelve `HtmlVideoBackend` cuando `window.webapis` no existe.
- `html-video.backend.spec.ts`: mapea `MediaError.code` correctamente.

---

## 11. Resumen de decisiones clave

1. **Estado centralizado** en `PlayerService` (signals), el componente es solo vista.
2. **Abstracción `VideoBackend`** + factory por entorno → único punto donde se decide HTML5 vs AVPlay; impide ejecutar AVPlay fuera de Tizen.
3. **Token JWT vía `?token=`** en la URL del `<src>` porque `<video>` y AVPlay no envían headers. Requiere coordinación con backend (extender guard).
4. **Validación estricta de URL** (debe ser absoluta http/https) antes de invocar AVPlay → elimina `filesystem: <illegal path>`.
5. **Eliminación de `@HostListener`** y migración a `host: {}` por cumplimiento de las instrucciones del proyecto.
6. **UX de error/loading** explícita con componentes dedicados, focusables ≥ 80x80, TV-safe.
7. **Series unificadas a `MediaItem`**: el reproductor solo conoce `mediaId`; la resolución de episodios queda para fase 2 sin acoplar el reproductor a `SeriesService`.
8. **Progreso** reportado cada 10 s y en `dispose()`.
9. **Sin cambios en `nostromo-api` ni `nostromo-admin`** en esta fase; solo se documenta la dependencia en el guard.
