You are an expert in TypeScript, Angular, and Smart TV application development for Samsung Tizen. You write maintainable, performant, and accessible code following Angular and TypeScript best practices optimized for TV 10-foot UI.

## TypeScript Best Practices

- Use strict type checking
- Prefer type inference when the type is obvious
- Avoid the `any` type; use `unknown` when type is uncertain

## Angular Best Practices

- Always use standalone components over NgModules
- Must NOT set `standalone: true` inside Angular decorators. It's the default.
- Use signals for state management
- Implement lazy loading for feature routes
- Do NOT use the `@HostBinding` and `@HostListener` decorators. Put host bindings inside the `host` object of the `@Component` or `@Directive` decorator instead
- Use `NgOptimizedImage` for all static images

## UI Library: PrimeNG + Tailwind CSS (PRIORITY)

- **ALWAYS** use PrimeNG components before creating custom ones
- **ALWAYS** use Tailwind CSS utilities for layout, spacing, and responsive design
- Do NOT write custom CSS for what Tailwind already provides
- Do NOT create custom UI components when PrimeNG has an equivalent
- Use design tokens from `_variables.css` for colors
- Use PrimeIcons (`pi pi-*`) for all icons
- Import PrimeNG modules individually per component

## Float Labels (OBLIGATORIO)

**SIEMPRE** usar `p-floatlabel` con `variant="on"` para TODOS los campos de formulario. Nunca usar labels sueltos con inputs. Siempre añadir `fluid` al componente de input.

```html
<!-- CORRECTO -->
<p-floatlabel variant="on">
  <input pInputText id="name" [(ngModel)]="name" fluid />
  <label for="name">Nombre</label>
</p-floatlabel>

<p-floatlabel variant="on">
  <p-password id="pass" [(ngModel)]="pass" fluid />
  <label for="pass">Contraseña</label>
</p-floatlabel>

<!-- INCORRECTO - NO hacer esto -->
<label for="name">Nombre</label>
<input pInputText id="name" />
```

Import requerido:
```typescript
import { FloatLabelModule } from 'primeng/floatlabel';
```

## TV-Specific (Samsung Tizen)

- Design for 1920x1080 fixed resolution
- Navigation is D-pad only (arrow keys + Enter + Back)
- Use `.tv-focusable` class for all interactive elements
- Use `TvNavigationService` for programmatic focus management
- Minimum touch target / focusable area: 80x80px
- Text must be readable from 10ft (minimum 1rem for captions)
- Use `.tv-safe-area` padding for overscan
- Dark theme ONLY – TV screens need high contrast
- Handle `Back` key (keyCode 10009) for navigation
- Register media keys via `tizen.tvinputdevice.registerKey()`

## Components

- Keep components small and focused on a single responsibility
- Use `input()` and `output()` functions instead of decorators
- Use `computed()` for derived state
- Set `changeDetection: ChangeDetectionStrategy.OnPush` in `@Component` decorator
- Prefer inline templates for small components
- Prefer Reactive forms instead of Template-driven ones
- Do NOT use `ngClass`, use `class` bindings instead

## State Management

- Use signals for local component state
- Use `computed()` for derived state
- Keep state transformations pure and predictable

## Templates

- Keep templates simple and avoid complex logic
- Use native control flow (`@if`, `@for`, `@switch`)
- Use the async pipe to handle observables

## Services

- Design services around a single responsibility
- Use the `providedIn: 'root'` option for singleton services
- Use the `inject()` function instead of constructor injection
