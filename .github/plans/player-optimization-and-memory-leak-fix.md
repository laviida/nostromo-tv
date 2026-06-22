# Plan: Optimización del Reproductor y Fix de Fugas de Memoria (TV)

## Resumen

Hardening del reproductor de Nostromo TV para eliminar fugas de memoria, prevenir seeks redundantes y mejorar la resiliencia ante errores de stream.

**Orden de implementación**: T1 → T3 → T2 (limpieza → errores → debounce)

---

## T1: Verificar y mejorar limpieza del backend en destroy

**Esfuerzo estimado**: 2-3 horas
**Prioridad**: Alta (causa raíz de memory leaks)

### Problema

Actualmente, `HtmlVideoBackend.destroy()` hace `video.pause()`, `removeAttribute("src")`, `load()`, `remove()`, pero **NUNCA remueve los event listeners** que se registraron en `bindListeners()`. Esto significa:

- 11 event listeners permanecen referenciados en el DOM element (aunque el element se remueva, las callbacks mantienen referencias al backend)
- `this.events`, `this.host`, `this.wasPlayingBeforeSeek` no se limpian antes de nullificar
- En `TizenAvPlayBackend.destroy()`, el listener de AVPlay no se limpia explícitamente (`setListener` con null)

### Archivos a modificar

#### 1. `src/app/features/player/backends/html-video.backend.ts`

**Cambio**: Refactorizar `destroy()` para remover todos los event listeners antes de destruir el elemento.

**Antes**:

```typescript
destroy(): void {
  const video = this.video;
  if (video) {
    try {
      video.pause();
      video.removeAttribute("src");
      video.load();
    } catch {
      /* ignore */
    }
    video.remove();
  }
  this.video = null;
  this.host = null;
  this.events = null;
}
```

**Después**:

```typescript
destroy(): void {
  const video = this.video;
  if (video) {
    // 1. Limpiar TODOS los event listeners ANTES de remover el elemento
    this.unbindListeners(video);

    try {
      video.pause();
      video.removeAttribute("src");
      video.load();
    } catch {
      /* ignore */
    }
    video.remove();
  }

  // 2. Limpiar referencias en orden inverso a la creación
  this.events = null;
  this.host = null;
  this.video = null;
  this.wasPlayingBeforeSeek = false;
}
```

**Nuevo método privado** (agregar después de `mapVideoError`):

```typescript
private unbindListeners(video: HTMLVideoElement): void {
  const events = [
    "loadedmetadata",
    "durationchange",
    "timeupdate",
    "progress",
    "waiting",
    "playing",
    "pause",
    "seeking",
    "seeked",
    "ended",
    "error",
  ];
  for (const event of events) {
    video.removeEventListener(event, () => {});
  }
}
```

**⚠️ IMPORTANTE**: El enfoque anterior con `removeEventListener(event, () => {})` **NO FUNCIONA** porque las funciones arrow son nuevas cada vez. La solución correcta es refactorizar `bindListeners` para almacenar referencias a las callbacks:

**Solución correcta — Refactorizar para almacenar referencias**:

```typescript
export class HtmlVideoBackend implements VideoBackend {
  readonly name = "html" as const;

  private video: HTMLVideoElement | null = null;
  private host: HTMLElement | null = null;
  private events: VideoBackendEvents | null = null;
  private wasPlayingBeforeSeek = false;
  /** Referencias a las callbacks para poder removerlas después. */
  private listenerRefs: Map<string, WeakMap<HTMLElement, () => void>> | null = null;

  attach(host: HTMLElement, events: VideoBackendEvents): void {
    this.host = host;
    this.events = events;
    this.listenerRefs = new Map();

    const video = host.ownerDocument.createElement("video");
    video.className = "w-full h-full object-contain bg-black";
    video.setAttribute("playsinline", "");
    video.preload = "auto";
    video.autoplay = false;
    video.controls = false;

    this.bindListeners(video);

    host.appendChild(video);
    this.video = video;
  }

  private bindListener(video: HTMLElement, event: string, callback: () => void): void {
    if (!this.listenerRefs) return;
    let perElement = this.listenerRefs.get(event);
    if (!perElement) {
      perElement = new WeakMap();
      this.listenerRefs.set(event, perElement);
    }
    perElement.set(video, callback);
    video.addEventListener(event, callback);
  }

  private unbindListeners(video: HTMLVideoElement): void {
    const perElement = this.listenerRefs?.get("error");
    // ... approach simplificada below
  }
```

**Solución más limpia — Almacenar callbacks en un Map simple**:

```typescript
export class HtmlVideoBackend implements VideoBackend {
  // ...existing fields...

  /** Map de event → callback para poder removerlos en destroy. */
  private boundListeners: Map<string, WeakMap<HTMLVideoElement, () => void>> | null = null;

  attach(host: HTMLElement, events: VideoBackendEvents): void {
    this.host = host;
    this.events = events;
    this.boundListeners = new Map();
    // ...existing code...
  }

  private bindListener(video: HTMLVideoElement, event: string, callback: () => void): void {
    video.addEventListener(event, callback);
    let map = this.boundListeners?.get(event);
    if (!map) {
      map = new WeakMap();
      this.boundListeners!.set(event, map);
    }
    map.set(video, callback);
  }

  private unbindListeners(video: HTMLVideoElement): void {
    if (!this.boundListeners) return;
    for (const [event, map] of this.boundListeners) {
      const cb = map.get(video);
      if (cb) {
        video.removeEventListener(event, cb);
      }
    }
  }

  destroy(): void {
    const video = this.video;
    if (video) {
      this.unbindListeners(video);
      try {
        video.pause();
        video.removeAttribute("src");
        video.load();
      } catch {
        /* ignore */
      }
      video.remove();
    }
    this.boundListeners = null;
    this.events = null;
    this.host = null;
    this.video = null;
    this.wasPlayingBeforeSeek = false;
  }
}
```

Luego reemplazar cada `video.addEventListener(...)` en `bindListeners()` por `this.bindListener(video, "eventname", () => { ... })`.

#### 2. `src/app/features/player/backends/tizen-avplay.backend.ts`

**Cambio**: Limpiar el listener de AVPlay y cerrar el stream correctamente.

**Antes**:

```typescript
destroy(): void {
  if (this.avPlayer) {
    try {
      this.avPlayer.stop();
      this.avPlayer.close();
    } catch {
      /* ignore */
    }
  }
  this.avPlayer = null;
  if (this.displayObject) {
    this.displayObject.remove();
    this.displayObject = null;
  }
  this.host = null;
  this.events = null;
}
```

**Después**:

```typescript
destroy(): void {
  // 1. Detener y cerrar el player AVPlay
  if (this.avPlayer) {
    try {
      this.avPlayer.stop();
    } catch {
      /* ignore */
    }
    try {
      this.avPlayer.close();
    } catch {
      /* ignore */
    }
    // Limpiar el listener para evitar callbacks post-destroy
    try {
      this.avPlayer.setListener({});
    } catch {
      /* ignore */
    }
  }

  // 2. Limpiar referencias en orden inverso
  this.events = null;
  this.avPlayer = null;
  if (this.displayObject) {
    this.displayObject.remove();
    this.displayObject = null;
  }
  this.host = null;
}
```

### Criterios de aceptación T1

- [ ] `HtmlVideoBackend.destroy()` remueve los 11 event listeners registrados
- [ ] `TizenAvPlayBackend.destroy()` llama a `stop()`, `close()` y `setListener({})`
- [ ] No hay referencias circulares entre backend → events → callbacks tras destroy
- [ ] `boundListeners` se setea a `null` en destroy (GC puede recolectar)
- [ ] En Chrome DevTools → Memory → Heap snapshot: tras attach→load→destroy→GC, no quedan nodes de video element

### Riesgos y mitigaciones

| Riesgo                                                      | Mitigación                                                                |
| ----------------------------------------------------------- | ------------------------------------------------------------------------- |
| WeakMap overhead mínimo                                     | Negligible — solo se usa en attach/destroy, no en hot path                |
| AVPlay `setListener({})` puede no existir en firmware viejo | Envuelto en try/catch                                                     |
| Alguien llama a `attach()` dos veces                        | `boundListeners` se re-crea en attach, los viejos se orfanean (aceptable) |

---

## T3: Mejorar manejo de error de stream

**Esfuerzo estimado**: 3-4 horas
**Prioridad**: Alta (robustez del player)

### Problema

Actualmente, cuando el stream falla:

1. El backend emite `onError` y cambia status a `"error"` (ya funciona)
2. El componente muestra `app-player-error` (ya existe y tiene botón "Reintentar")
3. **PERO**: el `retry()` del componente NO está implementado — el componente tiene `(retry)="retry()"` en el template pero no hay método `retry()` en el componente
4. No hay protección contra doble procesamiento de error (el evento `error` del video puede dispararse múltiples veces)
5. No hay mecanismo de retry a nivel de backend (reconstruir el backend)

### Archivos a modificar

#### 1. `src/app/features/player/player.component.ts`

**Cambio**: Implementar el método `retry()` que reconstruye el backend y recarga el stream.

**Agregar método `retry()`** (después de `onSelectQuality`):

```typescript
retry(): void {
  if (!this.mediaId) return;
  // Reconstruir el player desde cero
  this.playerService.dispose();
  this.playerService.attach(this.hostEl().nativeElement);
  void this.playerService.loadMedia(this.mediaId, { restart: this.restart }).then(() => this.updateTitles());
  this.showControls();
}

exit(): void {
  this.playerService.dispose();
  void this.router.navigate(["/"]);
}
```

**Proteger contra doble procesamiento de error** en `PlayerService.setError()`:

**Antes**:

```typescript
private setError(err: PlayerError): void {
  console.error("[Player]", err);
  this._error.set(err);
  this._status.set("error");
}
```

**Después**:

```typescript
private setError(err: PlayerError): void {
  // Evitar doble procesamiento: si ya estamos en error, no sobrescribir
  if (this._status() === "error") return;
  console.error("[Player]", err);
  this._error.set(err);
  this._status.set("error");
}
```

#### 2. `src/app/features/player/services/player.service.ts`

**Cambio**: Añadir un flag `isErrorHandled` para evitar que múltiples eventos `error` del backend generen múltiples estados de error.

**Agregar campo**:

```typescript
private backend: VideoBackend | null = null;
private host: HTMLElement | null = null;
private progressTimer: ReturnType<typeof setInterval> | null = null;
private disposed = false;
private currentMediaId: string | null = null;
/** Evita doble procesamiento de errores del backend. */
private errorHandled = false;
```

**Modificar `buildEvents()`** para usar el flag:

```typescript
private buildEvents(): VideoBackendEvents {
  return {
    onTimeUpdate: (t) => this._currentTime.set(t),
    onDurationChange: (d) => this._duration.set(d),
    onBuffered: (p) => this._bufferedPercent.set(p),
    onStatus: (s) => {
      if (s === "error" && this.errorHandled) return;
      this._status.set(s);
    },
    onError: (e) => {
      if (this.errorHandled) return;
      this.errorHandled = true;
      this.setError(e);
    },
    onEnded: () => this.reportProgressNow(),
  };
}
```

**Resetear `errorHandled` en `reset()` y `loadMedia()`**:

```typescript
private reset(): void {
  this._currentTime.set(0);
  this._duration.set(0);
  this._bufferedPercent.set(0);
  this._error.set(null);
  this._mediaItem.set(null);
  this._playbackInfo.set(null);
  this._selection.set({ audioIndex: null, subtitleIndex: null, profile: "original" });
  this._status.set("idle");
  this.errorHandled = false;
}
```

**Resetear en `loadMedia()` al inicio**:

```typescript
async loadMedia(mediaId: string, opts: { restart?: boolean } = {}): Promise<void> {
  if (!this.backend) {
    this.setError({
      code: "BACKEND_UNAVAILABLE",
      message: "El reproductor no está inicializado",
    });
    return;
  }

  this.reset();
  this.errorHandled = false;  // <-- explícito
  this.currentMediaId = mediaId;
  // ...existing code...
}
```

#### 3. `src/app/features/player/backends/html-video.backend.ts`

**Cambio**: Limitar la emisión de eventos `error` a uno solo por carga.

**Agregar campo**:

```typescript
private video: HTMLVideoElement | null = null;
private host: HTMLElement | null = null;
private events: VideoBackendEvents | null = null;
private wasPlayingBeforeSeek = false;
/** Evita emitir error múltiples veces por el mismo fallo de stream. */
private errorEmitted = false;
```

**Modificar `bindListeners`** para el evento `error`:

```typescript
video.addEventListener("error", () => {
  if (this.errorEmitted) return;
  this.errorEmitted = true;
  this.emitError(this.mapVideoError(video));
});
```

**Resetear en `load()`**:

```typescript
async load(url: string, startAt = 0): Promise<void> {
  // ...existing code...
  this.errorEmitted = false;  // <-- reset para cada nueva carga
  // ...existing code...
}
```

**Resetear en `destroy()`**:

```typescript
destroy(): void {
  // ...existing cleanup...
  this.errorEmitted = false;
}
```

#### 4. `src/app/features/player/backends/tizen-avplay.backend.ts`

**Cambio**: Mismo patrón de protección contra doble error.

**Agregar campo**:

```typescript
private durationMs = 0;
private volume = 1;
private muted = false;
/** Evita emitir error múltiples veces. */
private errorEmitted = false;
```

**Modificar `buildListener()` → `onerror`**:

```typescript
onerror: (errorType) => {
  if (this.errorEmitted) return;
  this.errorEmitted = true;
  this.emitError({
    code: "UNKNOWN",
    message: `AVPlay error: ${errorType}`,
  });
},
```

**Resetear en `load()` y `destroy()`**:

```typescript
async load(url: string, startAt = 0): Promise<void> {
  // ...existing code...
  this.errorEmitted = false;
  // ...existing code...
}

destroy(): void {
  // ...existing code...
  this.errorEmitted = false;
}
```

### Criterios de aceptación T3

- [ ] `PlayerComponent.retry()` reconstruye el backend y recarga el media
- [ ] `PlayerComponent.exit()` navega al home tras dispose
- [ ] `PlayerService.setError()` ignora llamadas duplicadas cuando status ya es `"error"`
- [ ] `PlayerService.errorHandled` se resetea en `reset()` y `loadMedia()`
- [ ] `HtmlVideoBackend` emite `error` solo una vez por carga
- [ ] `TizenAvPlayBackend` emite `error` solo una vez por carga
- [ ] UI de error muestra botón "Reintentar" funcional
- [ ] Tras retry, el player queda en estado funcional (no roto)

### Riesgos y mitigaciones

| Riesgo                                                                  | Mitigación                                                                                                        |
| ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `dispose()` + `attach()` + `loadMedia()` en secuencia rápida puede race | El flag `disposed` en PlayerService previene operaciones post-dispose                                             |
| `errorHandled` bloquea errores legítimos tras recovery                  | Se resetea en cada `loadMedia()` y `reset()`                                                                      |
| Retry sin timeout puede quedar colgado si el servidor sigue fallando    | El backend ya tiene su propio timeout de carga (Promise sin resolve) — se podría añadir timeout externo en futuro |

---

## T2: Implementar debounce en seeks rápidos

**Esfuerzo estimado**: 1-2 horas
**Prioridad**: Media (optimización UX, no crítico para memory leaks)

### Problema

Cuando el usuario presiona flechas izquierda/derecha repetidamente en TV, cada presión genera un `seekRelative()` que llama al backend. En HTML5 video, `video.currentTime = X` es nativo y no spawna FFmpeg, pero seeks redundantes causan:

- Parpadeo visual en la UI de controles
- Eventos `seeking`/`seeked` innecesarios
- Reportes de playback progress intermedios

### Archivos a modificar

#### 1. `src/app/features/player/player.component.ts`

**Cambio**: Añadir debounce de 500ms en `seekRelative()`, sin afectar `seekTo`.

**Agregar campos**:

```typescript
private hideInfoTimer: ReturnType<typeof setTimeout> | null = null;
private closeSettingsHandler: (() => void) | null = null;
/** Debounce para seeks relativos: solo el último se ejecuta. */
private seekDebounceTimer: ReturnType<typeof setTimeout> | null = null;
private pendingSeekDelta: number | null = null;
```

**Modificar `seekRelative()`**:

```typescript
seekRelative(delta: number): void {
  // Clear any pending debounce
  if (this.seekDebounceTimer) {
    clearTimeout(this.seekDebounceTimer);
    console.debug("[Player] Seek relativo debounce: ignorado delta", delta, "pending", this.pendingSeekDelta);
  }

  this.pendingSeekDelta = delta;
  this.seekDebounceTimer = setTimeout(() => {
    this.seekDebounceTimer = null;
    if (this.pendingSeekDelta !== null) {
      console.debug("[Player] Seek relativo ejecutado:", this.pendingSeekDelta);
      this.playerService.seekRelative(this.pendingSeekDelta!);
      this.pendingSeekDelta = null;
    }
  }, 500);

  this.showControls();
}
```

**Limpiar en `ngOnDestroy()`**:

```typescript
ngOnDestroy(): void {
  this.clearTimers();
  if (this.seekDebounceTimer) {
    clearTimeout(this.seekDebounceTimer);
    this.seekDebounceTimer = null;
  }
  this.keyRouter.resumeNavigation();
  this.playerService.dispose();
}
```

#### 2. `src/app/features/player/player.component.ts` — `clearTimers()`

**Antes**:

```typescript
private clearTimers(): void {
  if (this.hideControlsTimer) {
    clearTimeout(this.hideControlsTimer);
    this.hideControlsTimer = null;
  }
  if (this.hideInfoTimer) {
    clearTimeout(this.hideInfoTimer);
    this.hideInfoTimer = null;
  }
}
```

**Después**:

```typescript
private clearTimers(): void {
  if (this.hideControlsTimer) {
    clearTimeout(this.hideControlsTimer);
    this.hideControlsTimer = null;
  }
  if (this.hideInfoTimer) {
    clearTimeout(this.hideInfoTimer);
    this.hideInfoTimer = null;
  }
  if (this.seekDebounceTimer) {
    clearTimeout(this.seekDebounceTimer);
    this.seekDebounceTimer = null;
  }
}
```

### Criterios de aceptación T2

- [ ] 3 flechas en < 500ms → solo el último seek se ejecuta
- [ ] Log de debug visible cuando un seek se ignora por debounce
- [ ] `seekTo()` (llamado directamente, no vía `seekRelative`) NO se debounce
- [ ] Al salir del componente, el timer se limpia (no hay memory leak)
- [ ] El debounce no bloquea `showControls()` (UI sigue respondiendo)

### Riesgos y mitigaciones

| Riesgo                                                               | Mitigación                                                                            |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Usuario espera 500ms tras última flecha antes de ver efecto          | 500ms es estándar en TV UX. El feedback visual de controles ya aparece inmediatamente |
| `seekRelative` desde código externo (media keys) también se debounce | Intencional — media keys rápidas también benefician del debounce                      |

---

## Resumen de cambios por archivo

| Archivo                   | Tarea | Tipo      | Descripción                                                                       |
| ------------------------- | ----- | --------- | --------------------------------------------------------------------------------- |
| `html-video.backend.ts`   | T1    | Modificar | Almacenar refs de callbacks, `unbindListeners()`, cleanup completo en `destroy()` |
| `html-video.backend.ts`   | T3    | Modificar | Flag `errorEmitted`, reset en `load()`/`destroy()`                                |
| `tizen-avplay.backend.ts` | T1    | Modificar | `setListener({})` en destroy, orden de cleanup                                    |
| `tizen-avplay.backend.ts` | T3    | Modificar | Flag `errorEmitted`, reset en `load()`/`destroy()`                                |
| `player.service.ts`       | T3    | Modificar | Flag `errorHandled`, protección en `setError()`, reset en `reset()`/`loadMedia()` |
| `player.component.ts`     | T3    | Modificar | Implementar `retry()` y `exit()`                                                  |
| `player.component.ts`     | T2    | Modificar | Debounce en `seekRelative()`, cleanup en `ngOnDestroy()`                          |

## Tests a generar

No existen tests actuales para el player (`file_search` no encontró `**/player/**/*.spec.ts`). Se recomienda crear:

### Tests unitarios — `player.service.spec.ts`

- [ ] `setError()` no sobrescribe error si status ya es `"error"`
- [ ] `errorHandled` se resetea en `reset()`
- [ ] `buildEvents()` ignora `onError` duplicado cuando `errorHandled = true`
- [ ] `dispose()` limpia backend y detiene progress timer
- [ ] `setAudioTrack()` recarga stream con posición actual

### Tests unitarios — `html-video.backend.spec.ts`

- [ ] `destroy()` remueve todos los event listeners
- [ ] `error` se emite solo una vez por carga
- [ ] `errorEmitted` se resetea en `load()`
- [ ] `bindListeners` registra correctamente los 11 eventos

### Tests unitarios — `tizen-avplay.backend.spec.ts`

- [ ] `destroy()` llama a `stop()`, `close()`, `setListener({})`
- [ ] `error` se emite solo una vez por carga

### Tests de integración — `player.component.spec.ts`

- [ ] `retry()` reconstruye backend y recarga media
- [ ] `exit()` navega al home
- [ ] `seekRelative()` debounce: 3 llamadas en 200ms → 1 ejecución real

---

## Criterios de aceptación generales

1. **Memory**: Tras attach → load → play → 10 seeks → destroy → GC → heap snapshot no muestra nodes de video element ni referencias al backend
2. **Error recovery**: Tras error de stream, el usuario puede pulsar "Reintentar" y el video reproduce correctamente
3. **Debounce**: 5 seeks rápidos → 1 solo seek ejecutado
4. **No regression**: Play/pause, volumen, settings, calidad, audio, subtítulos siguen funcionando
5. **TV navigation**: D-pad sigue funcionando correctamente tras todos los cambios
6. **No se introduce `standalone: true`**, `@HostBinding`, `@HostListener`, `ngClass`

## Orden de implementación recomendado

1. **T1** (backends) — Base sólida, elimina fugas
2. **T3** (error handling) — Robustez del player
3. **T2** (debounce) — Optimización UX
