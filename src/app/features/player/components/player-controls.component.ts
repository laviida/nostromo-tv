import { Component, ChangeDetectionStrategy, input, output, computed } from "@angular/core";

@Component({
  selector: "app-player-controls",
  template: `
    <div
      class="absolute inset-0 flex flex-col justify-between transition-opacity duration-300"
      [class.opacity-0]="!visible()"
      [class.pointer-events-none]="!visible()"
    >
      <!-- Top gradient + title -->
      <div class="bg-linear-to-b from-black/80 to-transparent px-(--tv-safe-x) pt-(--tv-safe-y) pb-12">
        <h2 class="text-2xl font-semibold text-nostromo-text">{{ title() }}</h2>
      </div>

      <!-- Center transport buttons -->
      <div class="flex items-center justify-center gap-6">
        <button
          class="tv-focusable flex items-center justify-center rounded-full bg-white/15 backdrop-blur-sm text-nostromo-text hover:bg-white/25 transition-colors"
          style="width: 80px; height: 80px;"
          tabindex="0"
          aria-label="Retroceder 30 segundos"
          (click)="rewind30.emit()"
          (keydown.enter)="rewind30.emit()"
        >
          <span class="relative flex items-center justify-center">
            <i class="pi pi-replay text-3xl"></i>
            <span class="absolute -bottom-1 text-[10px] font-bold">30</span>
          </span>
        </button>
        <button
          class="tv-focusable flex items-center justify-center rounded-full bg-white/15 backdrop-blur-sm text-nostromo-text hover:bg-white/25 transition-colors"
          style="width: 80px; height: 80px;"
          tabindex="0"
          aria-label="Retroceder 10 segundos"
          (click)="rewind10.emit()"
          (keydown.enter)="rewind10.emit()"
        >
          <i class="pi pi-backward text-3xl"></i>
        </button>
        <button
          class="tv-focusable flex items-center justify-center rounded-full bg-white/25 backdrop-blur-sm text-nostromo-text hover:bg-white/35 transition-colors"
          style="width: 96px; height: 96px;"
          tabindex="0"
          [attr.aria-label]="paused() ? 'Reproducir' : 'Pausar'"
          (click)="togglePlay.emit()"
          (keydown.enter)="togglePlay.emit()"
        >
          <i class="pi text-5xl" [class.pi-play]="paused()" [class.pi-pause]="!paused()"></i>
        </button>
        <button
          class="tv-focusable flex items-center justify-center rounded-full bg-white/15 backdrop-blur-sm text-nostromo-text hover:bg-white/25 transition-colors"
          style="width: 80px; height: 80px;"
          tabindex="0"
          aria-label="Avanzar 10 segundos"
          (click)="forward10.emit()"
          (keydown.enter)="forward10.emit()"
        >
          <i class="pi pi-forward text-3xl"></i>
        </button>
        <button
          class="tv-focusable flex items-center justify-center rounded-full bg-white/15 backdrop-blur-sm text-nostromo-text hover:bg-white/25 transition-colors"
          style="width: 80px; height: 80px;"
          tabindex="0"
          aria-label="Avanzar 30 segundos"
          (click)="forward30.emit()"
          (keydown.enter)="forward30.emit()"
        >
          <span class="relative flex items-center justify-center">
            <i class="pi pi-forward text-3xl"></i>
            <span class="absolute -bottom-1 text-[10px] font-bold">30</span>
          </span>
        </button>
      </div>

      <!-- Bottom: progress bar + time + volume -->
      <div
        class="bg-linear-to-t from-black/80 to-transparent px-(--tv-safe-x) pb-(--tv-safe-y) pt-12 flex flex-col gap-4"
      >
        <div class="flex items-center gap-4">
          <span class="text-sm text-nostromo-text font-mono min-w-15">{{ formatTime(currentTime()) }}</span>
          <div class="flex-1 h-1.5 bg-white/20 rounded-full relative">
            <div class="absolute top-0 left-0 h-full bg-white/30 rounded-full" [style.width.%]="buffered()"></div>
            <div
              class="absolute top-0 left-0 h-full bg-nostromo-primary rounded-full transition-all"
              [style.width.%]="progressPercent()"
            ></div>
            <div
              class="absolute top-1/2 -translate-y-1/2 w-4 h-4 bg-nostromo-primary rounded-full shadow-lg"
              [style.left.%]="progressPercent()"
              [style.marginLeft.px]="-8"
            ></div>
          </div>
          <span class="text-sm text-nostromo-text font-mono min-w-15 text-right">{{ formatTime(duration()) }}</span>
        </div>

        <div class="flex items-center justify-end gap-3">
          @if (hasSettings()) {
            <button
              class="tv-focusable flex items-center justify-center rounded-full bg-white/15 text-nostromo-text hover:bg-white/25 transition-colors mr-2"
              style="width: 80px; height: 80px;"
              tabindex="0"
              aria-label="Subtítulos, audio y calidad"
              (click)="openSettings.emit()"
              (keydown.enter)="openSettings.emit()"
            >
              <i class="pi pi-cog text-2xl"></i>
            </button>
          }
          <button
            class="tv-focusable flex items-center justify-center rounded-full bg-white/15 text-nostromo-text hover:bg-white/25 transition-colors"
            style="width: 80px; height: 80px;"
            tabindex="0"
            aria-label="Bajar volumen"
            (click)="volumeDown.emit()"
            (keydown.enter)="volumeDown.emit()"
          >
            <i class="pi pi-volume-down text-2xl"></i>
          </button>
          <button
            class="tv-focusable flex items-center justify-center rounded-full bg-white/15 text-nostromo-text hover:bg-white/25 transition-colors"
            style="width: 80px; height: 80px;"
            tabindex="0"
            [attr.aria-label]="muted() ? 'Activar sonido' : 'Silenciar'"
            (click)="toggleMute.emit()"
            (keydown.enter)="toggleMute.emit()"
          >
            <i class="pi text-2xl" [class.pi-volume-off]="muted()" [class.pi-volume-up]="!muted()"></i>
          </button>
          <button
            class="tv-focusable flex items-center justify-center rounded-full bg-white/15 text-nostromo-text hover:bg-white/25 transition-colors"
            style="width: 80px; height: 80px;"
            tabindex="0"
            aria-label="Subir volumen"
            (click)="volumeUp.emit()"
            (keydown.enter)="volumeUp.emit()"
          >
            <i class="pi pi-volume-up text-2xl"></i>
          </button>
          <div class="ml-2 w-32 h-1.5 bg-white/20 rounded-full relative">
            <div
              class="absolute top-0 left-0 h-full bg-nostromo-primary rounded-full"
              [style.width.%]="volumePercent()"
            ></div>
          </div>
        </div>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlayerControlsComponent {
  readonly title = input<string>("");
  readonly paused = input<boolean>(true);
  readonly currentTime = input<number>(0);
  readonly duration = input<number>(0);
  readonly buffered = input<number>(0);
  readonly visible = input<boolean>(true);
  readonly volume = input<number>(1);
  readonly muted = input<boolean>(false);
  readonly hasSettings = input<boolean>(false);

  readonly togglePlay = output<void>();
  readonly rewind10 = output<void>();
  readonly forward10 = output<void>();
  readonly rewind30 = output<void>();
  readonly forward30 = output<void>();
  readonly volumeUp = output<void>();
  readonly volumeDown = output<void>();
  readonly toggleMute = output<void>();
  readonly openSettings = output<void>();

  readonly progressPercent = computed(() => {
    const dur = this.duration();
    return dur > 0 ? (this.currentTime() / dur) * 100 : 0;
  });

  readonly volumePercent = computed(() => Math.round(this.volume() * 100));

  formatTime(seconds: number): string {
    if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    const pad = (n: number): string => n.toString().padStart(2, "0");
    return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
  }
}
