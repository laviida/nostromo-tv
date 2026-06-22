# Skill: Tailwind-First Styling

## Regla principal

**SIEMPRE usar Tailwind CSS utilities antes que CSS custom.** Solo escribir CSS custom cuando Tailwind no cubra el caso de uso (animaciones complejas, pseudoelementos avanzados).

## Prioridad de estilos

1. **Tailwind utilities** → `class="flex items-center gap-4 p-6 rounded-xl bg-[var(--color-nostromo-surface)]"`
2. **Tokens CSS custom** (via arbitrary values) → `bg-[var(--color-nostromo-card)]`
3. **CSS custom** → Solo si no hay otra opción (keyframes, gradientes multi-stop complejos)

## Patrones comunes

### Layout

```html
<!-- Contenedor principal TV -->
<div class="h-full w-full p-12 pl-[72px] pr-[72px] pt-[48px] pb-[48px]">
  <!-- Grid de contenido -->
  <div class="grid grid-cols-6 gap-4">
    <!-- Row horizontal (carousel) -->
    <div class="flex gap-6 overflow-hidden"></div>
  </div>
</div>
```

### Cards de media

```html
<div
  class="relative w-[220px] shrink-0 rounded-xl overflow-hidden
            bg-[var(--color-nostromo-card)] border-2 border-transparent
            transition-all duration-200 ease-out
            focus:scale-105 focus:border-[var(--color-nostromo-primary)]
            focus:shadow-[0_0_20px_rgba(0,180,216,0.4)]"
></div>
```

### Textos

```html
<h1 class="text-4xl font-bold tracking-tight text-white">
  <h2 class="text-2xl font-semibold text-white">
    <p class="text-lg text-[var(--color-nostromo-text-muted)]">
      <span class="text-base text-[var(--color-nostromo-text-subtle)]"></span>
    </p>
  </h2>
</h1>
```

### Botones

```html
<button
  class="px-6 py-3 rounded-lg bg-[var(--color-nostromo-primary)]
               text-white font-semibold text-lg
               transition-all duration-200
               focus:scale-105 focus:shadow-[0_0_16px_rgba(0,180,216,0.5)]
               hover:bg-[var(--color-nostromo-primary-dark)]"
></button>
```

### Gradientes (hero/backdrop)

```html
<div
  class="absolute inset-0 bg-gradient-to-r from-[var(--color-nostromo-bg)]
            via-[var(--color-nostromo-bg)]/80 to-transparent"
></div>
```

## NO hacer

- ❌ No crear archivos `.scss` o `.css` por componente si Tailwind basta
- ❌ No usar `ngStyle` ni inline styles
- ❌ No duplicar lo que Tailwind ya tiene (flex, grid, spacing, colors)
- ❌ No usar valores px mágicos sin justificación (usar spacing scale)

## SÍ hacer

- ✅ Usar arbitrary values `[var(--token)]` para tokens del tema
- ✅ Usar responsive prefixes si necesario (`lg:`, `xl:`)
- ✅ Agrupar utilities con `@apply` SOLO en globals para `.tv-focusable` y similares
- ✅ Usar `class` binding condicional en Angular:
  ```typescript
  [class.scale-105]="isFocused()"
  [class.border-primary]="isActive()"
  ```
