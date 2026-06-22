# Skill: TV Component Patterns

## Principios de diseño TV (10-foot UI)

- Resolución fija: **1920×1080**
- Distancia de visión: ~3 metros (10 feet)
- Input: **D-pad** (flechas + Enter + Back)
- Área segura: **48px vertical, 72px horizontal**
- Tema: **Dark only** (alto contraste para pantallas grandes)

## Focus Management

Todo elemento interactivo DEBE:

1. Tener `tabindex="0"` o ser nativo focusable
2. Usar la clase `tv-focusable` o su equivalente Tailwind
3. Mostrar feedback visual claro al recibir foco

```html
<div
  tabindex="0"
  class="tv-focusable rounded-xl bg-[var(--color-nostromo-card)]
            border-2 border-transparent
            focus:scale-105 focus:border-[var(--color-nostromo-primary)]
            focus:shadow-[0_0_20px_rgba(0,180,216,0.4)]
            transition-all duration-200"
></div>
```

## Carousel Pattern (Horizontal Row)

```typescript
@Component({
  selector: 'app-media-row',
  template: `
    <section class="mb-10">
      <h2 class="text-2xl font-semibold text-white mb-4 pl-[72px]">
        {{ title() }}
      </h2>
      <div class="flex gap-5 pl-[72px] overflow-hidden"
           #rowContainer>
        @for (item of items(); track item.id) {
          <app-media-card
            [media]="item"
            class="shrink-0"
            tabindex="0" />
        }
      </div>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
```

## Hero Banner Pattern

```html
<section class="relative h-[540px] w-full">
  <!-- Backdrop image -->
  <img [src]="backdropUrl()" class="absolute inset-0 w-full h-full object-cover" />

  <!-- Gradient overlay -->
  <div
    class="absolute inset-0 bg-gradient-to-r from-[var(--color-nostromo-bg)]
              via-[var(--color-nostromo-bg)]/80 to-transparent"
  ></div>
  <div
    class="absolute inset-0 bg-gradient-to-t from-[var(--color-nostromo-bg)]
              via-transparent to-transparent"
  ></div>

  <!-- Content -->
  <div class="relative h-full flex flex-col justify-end p-12 pl-[72px] pb-16 max-w-[50%]">
    <h1 class="text-5xl font-bold tracking-tight text-white mb-4">{{ title() }}</h1>
    <p class="text-lg text-[var(--color-nostromo-text-muted)] line-clamp-3 mb-6">{{ overview() }}</p>
    <div class="flex gap-4">
      <button class="tv-focusable px-8 py-3 ...">▶ Reproducir</button>
      <button class="tv-focusable px-8 py-3 ...">ℹ Más info</button>
    </div>
  </div>
</section>
```

## Tamaños de card recomendados

| Tipo     | Ancho | Aspecto | Uso                          |
| -------- | ----- | ------- | ---------------------------- |
| Poster   | 185px | 2:3     | Películas, Series            |
| Backdrop | 320px | 16:9    | Continuar viendo, Tendencias |
| Square   | 185px | 1:1     | Género, Colección            |

## Animaciones

- **Duración máxima**: 300ms
- **Easing**: `ease-out` para entradas, `ease-in` para salidas
- **Transform only**: usar `scale` y `translate`, nunca animar `width`/`height`
- **GPU-accelerated**: `transform`, `opacity` solamente

## Keyboard handling

```typescript
@HostListener('keydown', ['$event'])
// NO usar @HostListener, usar host object:

host: {
  '(keydown)': 'onKeydown($event)'
}

onKeydown(event: KeyboardEvent) {
  switch (event.keyCode) {
    case 37: // LEFT
    case 39: // RIGHT
    case 38: // UP
    case 40: // DOWN
    case 13: // ENTER
    case 10009: // BACK (Tizen)
  }
}
```
