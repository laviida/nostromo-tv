# Skill: Performance Frontend

## Principios de rendimiento TV

Las Smart TVs tienen hardware limitado comparado con PCs/móviles. El rendimiento es CRÍTICO.

## Reglas

### Rendering

- **OnPush** en TODOS los componentes sin excepción
- **Zoneless** — ya configurado, no forzar CD manual salvo necesidad
- **trackBy** en TODOS los `@for` loops: `@for (item of items(); track item.id)`
- **Lazy load** todas las rutas de features
- **Virtual scroll** para listas largas (CDK VirtualScrolling)
- Evitar `*ngIf` flapping (show/hide rápido) — usar `[hidden]` si el contenido no cambia

### Imágenes

- **Lazy loading nativo**: `loading="lazy"` en imágenes fuera del viewport
- **Dimensiones explícitas**: siempre poner `width` y `height` en `<img>`
- **Formatos optimizados**: WebP con fallback a JPEG
- **Thumbnails**: solicitar al backend tamaños adecuados (no escalar 4K en el navegador)
- **Placeholder blur**: usar color sólido o blur hash mientras carga

### Datos

- **Infinite scroll / cursor pagination** — nunca cargar todo de golpe
- **Prefetch**: cargar datos de la siguiente sección mientras el usuario navega
- **Cache HTTP**: `staleWhileRevalidate` para metadatos y thumbnails
- **Debounce** en búsquedas (300ms mínimo)
- **AbortController**: cancelar requests obsoletas al navegar

### Memoria

- **Limitar DOM nodes**: no renderizar items fuera del viewport
- **Unsubscribe**: usar `takeUntilDestroyed()` o `DestroyRef`
- **Evitar closures pesadas** en event handlers
- **Image pools**: reusar elementos `<img>` en carousels (reciclar nodos)

### Animaciones

- Solo `transform` y `opacity` (composite-only)
- `will-change: transform` en elementos que se mueven frecuentemente
- Duración ≤ 300ms
- Deshabilitar animaciones si la TV reporta `prefers-reduced-motion`

## Infinite Scroll Pattern

```typescript
@Injectable({ providedIn: "root" })
export class MediaService {
  private readonly http = inject(HttpClient);

  getMedia(cursor?: string, limit = 20) {
    const params: Record<string, string> = { limit: limit.toString() };
    if (cursor) params["cursor"] = cursor;

    return this.http.get<PaginatedResponse<Media>>("/api/media", { params });
  }
}

interface PaginatedResponse<T> {
  data: T[];
  nextCursor: string | null;
  hasMore: boolean;
  total: number;
}
```
