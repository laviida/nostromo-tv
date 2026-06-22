import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, input, output, viewChild } from "@angular/core";
import { PlayerError } from "../player.types";

@Component({
  selector: "app-player-error",
  template: `
    <div
      class="absolute inset-0 flex flex-col items-center justify-center bg-black/90 z-20 gap-6 tv-safe-area text-center"
    >
      <i class="pi pi-exclamation-triangle text-6xl text-nostromo-primary"></i>
      <h2 class="text-3xl font-bold text-nostromo-text">No se puede reproducir</h2>
      <p class="text-lg text-nostromo-text-muted max-w-2xl">{{ error().message }}</p>
      <p class="text-sm text-nostromo-text-subtle">Código: {{ error().code }}</p>

      <div class="flex items-center gap-4 mt-4">
        <button
          #exitBtn
          class="tv-focusable flex items-center gap-3 px-10 py-5 bg-nostromo-primary text-nostromo-bg font-semibold rounded text-xl hover:bg-nostromo-primary-light transition-colors"
          style="min-width: 200px; min-height: 80px;"
          tabindex="0"
          (click)="exit.emit()"
          (keydown.enter)="exit.emit()"
        >
          <i class="pi pi-arrow-left text-2xl"></i>
          Volver
        </button>
        <button
          class="tv-focusable flex items-center gap-3 px-10 py-5 bg-white/10 text-nostromo-text font-semibold rounded text-xl hover:bg-white/20 transition-colors"
          style="min-width: 200px; min-height: 80px;"
          tabindex="0"
          (click)="retry.emit()"
          (keydown.enter)="retry.emit()"
        >
          <i class="pi pi-refresh text-2xl"></i>
          Reintentar
        </button>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlayerErrorComponent implements AfterViewInit {
  readonly error = input.required<PlayerError>();
  readonly retry = output<void>();
  readonly exit = output<void>();

  private readonly exitBtn = viewChild<ElementRef<HTMLButtonElement>>("exitBtn");

  ngAfterViewInit(): void {
    queueMicrotask(() => this.exitBtn()?.nativeElement.focus());
  }
}
