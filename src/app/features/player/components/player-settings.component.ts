import { Component, ChangeDetectionStrategy, input, output } from "@angular/core";
import { TvFocusableDirective } from "../../../core/directives/tv-focusable.directive";
import { AudioTrack, PlaybackInfo, QualityProfile, SubtitleTrack, TrackSelection } from "../player.types";

type Tab = "subtitles" | "audio" | "quality";

/**
 * Overlay de ajustes del reproductor: selección de subtítulos, pista de audio
 * y calidad. Navegable por D-pad; el cierre se gestiona desde el padre (Back).
 */
@Component({
  selector: "app-player-settings",
  imports: [TvFocusableDirective],
  template: `
    <div class="absolute inset-0 z-30 flex justify-end bg-black/60 backdrop-blur-sm">
      <aside class="w-[480px] max-w-full h-full bg-nostromo-surface/95 flex flex-col py-(--tv-safe-y) px-10 gap-6">
        <h2 class="text-3xl font-semibold text-nostromo-text">Ajustes</h2>

        <!-- Pestañas -->
        <div class="flex gap-3">
          @for (t of tabs; track t.id) {
            <button
              tvFocusable
              class="px-5 py-3 min-h-[64px] rounded-lg text-base font-medium transition-colors"
              [class.bg-nostromo-primary]="tab() === t.id"
              [class.text-nostromo-bg]="tab() === t.id"
              [class.bg-nostromo-surface-light]="tab() !== t.id"
              [class.text-nostromo-text-muted]="tab() !== t.id"
              (click)="changeTab.emit(t.id)"
            >
              {{ t.label }}
            </button>
          }
        </div>

        <!-- Opciones -->
        <div class="flex-1 overflow-y-auto flex flex-col gap-2">
          @switch (tab()) {
            @case ("subtitles") {
              <button
                tvFocusable
                class="text-left px-5 py-4 min-h-[72px] rounded-lg transition-colors"
                [class.bg-nostromo-primary]="selection().subtitleIndex === null"
                [class.text-nostromo-bg]="selection().subtitleIndex === null"
                [class.bg-nostromo-surface-light]="selection().subtitleIndex !== null"
                [class.text-nostromo-text]="selection().subtitleIndex !== null"
                (click)="selectSubtitle.emit(null)"
              >
                Desactivados
              </button>
              @for (sub of info()?.subtitles ?? []; track sub.index) {
                <button
                  tvFocusable
                  class="text-left px-5 py-4 min-h-[72px] rounded-lg transition-colors"
                  [class.bg-nostromo-primary]="selection().subtitleIndex === sub.index"
                  [class.text-nostromo-bg]="selection().subtitleIndex === sub.index"
                  [class.bg-nostromo-surface-light]="selection().subtitleIndex !== sub.index"
                  [class.text-nostromo-text]="selection().subtitleIndex !== sub.index"
                  (click)="selectSubtitle.emit(sub.index)"
                >
                  {{ subtitleLabel(sub) }}
                </button>
              } @empty {
                <p class="text-nostromo-text-muted px-5 py-4">No hay subtítulos disponibles.</p>
              }
            }
            @case ("audio") {
              @for (audio of info()?.audioTracks ?? []; track audio.index) {
                <button
                  tvFocusable
                  class="text-left px-5 py-4 min-h-[72px] rounded-lg transition-colors"
                  [class.bg-nostromo-primary]="selection().audioIndex === audio.index"
                  [class.text-nostromo-bg]="selection().audioIndex === audio.index"
                  [class.bg-nostromo-surface-light]="selection().audioIndex !== audio.index"
                  [class.text-nostromo-text]="selection().audioIndex !== audio.index"
                  (click)="selectAudio.emit(audio.index)"
                >
                  {{ audioLabel(audio) }}
                </button>
              } @empty {
                <p class="text-nostromo-text-muted px-5 py-4">No hay pistas de audio.</p>
              }
            }
            @case ("quality") {
              @for (q of info()?.qualities ?? []; track q.profile) {
                <button
                  tvFocusable
                  class="text-left px-5 py-4 min-h-[72px] rounded-lg transition-colors disabled:opacity-40"
                  [class.bg-nostromo-primary]="selection().profile === q.profile"
                  [class.text-nostromo-bg]="selection().profile === q.profile"
                  [class.bg-nostromo-surface-light]="selection().profile !== q.profile"
                  [class.text-nostromo-text]="selection().profile !== q.profile"
                  [disabled]="!q.available"
                  (click)="selectQuality.emit(q.profile)"
                >
                  {{ qualityLabel(q) }}
                </button>
              } @empty {
                <p class="text-nostromo-text-muted px-5 py-4">No hay perfiles de calidad.</p>
              }
            }
          }
        </div>

        <p class="text-sm text-nostromo-text-subtle">Pulsa Atrás para cerrar</p>
      </aside>
    </div>
  `,
  styles: `
    :host {
      display: contents;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlayerSettingsComponent {
  readonly info = input<PlaybackInfo | null>(null);
  readonly selection = input.required<TrackSelection>();
  readonly tab = input<Tab>("subtitles");

  readonly changeTab = output<Tab>();
  readonly selectSubtitle = output<number | null>();
  readonly selectAudio = output<number>();
  readonly selectQuality = output<string>();

  protected readonly tabs: { id: Tab; label: string }[] = [
    { id: "subtitles", label: "Subtítulos" },
    { id: "audio", label: "Audio" },
    { id: "quality", label: "Calidad" },
  ];

  subtitleLabel(sub: SubtitleTrack): string {
    return sub.label || sub.language || `Subtítulo ${sub.index}`;
  }

  audioLabel(audio: AudioTrack): string {
    const parts = [audio.label || audio.language || `Pista ${audio.index}`];
    if (audio.codec) parts.push(audio.codec.toUpperCase());
    return parts.join(" · ");
  }

  qualityLabel(q: QualityProfile): string {
    return q.available ? q.label : `${q.label} (no disponible)`;
  }
}
