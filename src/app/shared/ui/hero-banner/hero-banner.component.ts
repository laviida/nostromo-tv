import { Component, ChangeDetectionStrategy, input, output } from "@angular/core";
import { DecimalPipe } from "@angular/common";
import { TvFocusableDirective } from "../../../core/directives/tv-focusable.directive";
import { MediaItem } from "../../../core/services/media.service";

/**
 * Banner principal estilo Netflix/Plex. Muestra el backdrop a pantalla casi
 * completa con gradientes, logo o título grande, metadatos y CTAs navegables.
 */
@Component({
  selector: "app-hero-banner",
  imports: [DecimalPipe, TvFocusableDirective],
  template: `
    @if (item(); as media) {
      <section class="relative w-full h-[70vh] min-h-[520px] overflow-hidden tv-hero">
        <!-- Backdrop -->
        @if (media.backdropUrl) {
          <img
            [src]="media.backdropUrl"
            [alt]="media.title"
            class="absolute inset-0 w-full h-full object-cover tv-hero-fade"
          />
        } @else {
          <div class="absolute inset-0 bg-nostromo-surface"></div>
        }

        <!-- Gradientes -->
        <div class="absolute inset-0" style="background: var(--gradient-hero-horizontal)"></div>
        <div class="absolute inset-0" style="background: var(--gradient-hero-vertical)"></div>

        <!-- Contenido inferior-izquierda -->
        <div class="relative h-full flex flex-col justify-end pb-16 px-(--tv-safe-x) max-w-[60%] gap-4">
          @if (media.logoUrl) {
            <img [src]="media.logoUrl" [alt]="media.title" class="max-w-lg max-h-36 object-contain object-left" />
          } @else {
            <h1 class="text-5xl xl:text-6xl font-bold text-white leading-tight">{{ media.title }}</h1>
          }

          <!-- Meta -->
          <div class="flex items-center gap-4 text-lg text-nostromo-text-muted">
            @if (media.year) {
              <span class="font-medium">{{ media.year }}</span>
            }
            @if (media.rating) {
              <span class="flex items-center gap-1">
                <i class="pi pi-star-fill text-yellow-400"></i>
                {{ media.rating | number: "1.1-1" }}
              </span>
            }
            @if (media.genres?.length) {
              <span>{{ genresLabel(media.genres) }}</span>
            }
          </div>

          <!-- Sinopsis -->
          @if (media.overview) {
            <p class="text-xl text-nostromo-text-muted leading-relaxed line-clamp-3 max-w-2xl">
              {{ media.overview }}
            </p>
          }

          <!-- CTAs -->
          <div class="flex items-center gap-4 mt-2">
            <button
              tvFocusable
              class="flex items-center gap-3 px-10 py-4 min-h-[80px] bg-nostromo-primary text-nostromo-bg font-semibold rounded-lg text-xl hover:bg-nostromo-primary-light transition-colors"
              (click)="play.emit(media)"
            >
              <i class="pi pi-play-circle text-2xl"></i>
              {{ playLabel() }}
            </button>

            <button
              tvFocusable
              class="flex items-center gap-3 px-8 py-4 min-h-[80px] bg-white/10 text-white font-medium rounded-lg text-lg border border-white/20 hover:bg-white/20 backdrop-blur transition-colors"
              (click)="moreInfo.emit(media)"
            >
              <i class="pi pi-info-circle text-xl"></i>
              Más info
            </button>

            @if (showMyList()) {
              <button
                tvFocusable
                class="flex items-center gap-3 px-8 py-4 min-h-[80px] bg-white/10 text-white font-medium rounded-lg text-lg border border-white/20 hover:bg-white/20 backdrop-blur transition-colors"
                (click)="toggleMyList.emit(media)"
              >
                <i class="pi" [class.pi-plus]="!inMyList()" [class.pi-check]="inMyList()"></i>
                Mi lista
              </button>
            }
          </div>
        </div>
      </section>
    }
  `,
  styles: `
    :host {
      display: block;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeroBannerComponent {
  readonly item = input.required<MediaItem | null>();
  readonly showMyList = input<boolean>(true);
  readonly inMyList = input<boolean>(false);
  readonly playLabel = input<string>("Reproducir");

  readonly play = output<MediaItem>();
  readonly moreInfo = output<MediaItem>();
  readonly toggleMyList = output<MediaItem>();

  genresLabel(genres: string[] | null | undefined): string {
    return (genres ?? []).slice(0, 3).join(" · ");
  }
}
