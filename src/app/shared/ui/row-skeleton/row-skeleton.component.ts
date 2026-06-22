import { Component, ChangeDetectionStrategy } from "@angular/core";

/** Placeholder animado para una fila de catálogo mientras carga. */
@Component({
  selector: "app-row-skeleton",
  template: `
    <section class="flex flex-col gap-3 py-4">
      <div class="tv-skeleton h-7 w-48 rounded-md mx-(--tv-safe-x)"></div>
      <div class="tv-row">
        @for (i of placeholders; track i) {
          <div class="tv-skeleton shrink-0 rounded-lg" style="width: 200px; aspect-ratio: 2 / 3"></div>
        }
      </div>
    </section>
  `,
  styles: `
    :host {
      display: block;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RowSkeletonComponent {
  protected readonly placeholders = Array.from({ length: 8 }, (_, i) => i);
}
