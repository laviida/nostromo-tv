import { Component, ChangeDetectionStrategy, input, output, computed } from "@angular/core";
import { Episode } from "../../../shared/models/series.model";

@Component({
  selector: "app-episode-list-item",
  template: `
    <button
      class="tv-focusable w-full flex items-center gap-4 p-3 rounded-lg bg-nostromo-surface/50 hover:bg-nostromo-surface text-left transition-colors"
      [style.minHeight.px]="120"
      tabindex="0"
      (click)="play.emit()"
      (keydown.enter)="play.emit()"
    >
      <!-- Thumbnail -->
      <div
        class="relative shrink-0 rounded overflow-hidden bg-nostromo-surface-light"
        [style.width.px]="200"
        [style.height.px]="120"
      >
        @if (episode().backdropUrl || episode().posterUrl) {
          <img
            [src]="episode().backdropUrl || episode().posterUrl"
            [alt]="episode().title"
            class="w-full h-full object-cover"
          />
        } @else {
          <div class="w-full h-full flex items-center justify-center">
            <i class="pi pi-play text-3xl text-nostromo-text-subtle"></i>
          </div>
        }
      </div>

      <!-- Meta -->
      <div class="flex-1 min-w-0 flex flex-col gap-1">
        <div class="flex items-baseline gap-3">
          <span class="text-2xl font-bold text-nostromo-text shrink-0">{{ episode().episodeNumber }}</span>
          <span class="text-lg font-semibold text-nostromo-text truncate">
            {{ episode().episodeTitle || episode().title }}
          </span>
        </div>

        <div class="flex items-center gap-3 text-sm text-nostromo-text-muted">
          @if (durationLabel()) {
            <span>{{ durationLabel() }}</span>
          }
          @if (progressPct() === 0) {
            <span class="flex items-center gap-1 text-nostromo-primary">
              <i class="pi pi-play"></i>
              No visto
            </span>
          } @else if (progressPct() >= 90) {
            <span class="flex items-center gap-1 text-nostromo-text-subtle">
              <i class="pi pi-check"></i>
              Visto
            </span>
          }
        </div>

        @if (progressPct() > 0 && progressPct() < 90) {
          <div class="tv-progress mt-1">
            <div class="tv-progress-bar" [style.width.%]="progressPct()"></div>
          </div>
        }

        @if (episode().overview) {
          <p class="text-sm text-nostromo-text-muted line-clamp-2 mt-1">{{ episode().overview }}</p>
        }
      </div>
    </button>
  `,
  styles: `
    :host {
      display: block;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EpisodeListItemComponent {
  readonly episode = input.required<Episode>();
  readonly play = output<void>();

  readonly progressPct = computed(() => {
    const ep = this.episode();
    const dur = ep.durationSeconds ?? 0;
    const prog = ep.progressSeconds ?? 0;
    if (dur <= 0) return 0;
    return Math.min(100, Math.round((prog / dur) * 100));
  });

  readonly durationLabel = computed(() => {
    const dur = this.episode().durationSeconds;
    if (!dur) return null;
    const minutes = Math.round(dur / 60);
    return `${minutes} min`;
  });
}
