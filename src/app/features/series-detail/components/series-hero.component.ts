import { Component, ChangeDetectionStrategy, input, output, ElementRef, inject } from "@angular/core";

import { DecimalPipe } from "@angular/common";
import { Series } from "../../../shared/models/series.model";

@Component({
  selector: "app-series-hero",
  imports: [DecimalPipe],
  template: `
    @if (series(); as s) {
      <div class="relative w-full h-[80vh] min-h-[600px]">
        <div class="absolute inset-0">
          @if (s.backdropUrl) {
            <img [src]="s.backdropUrl" [alt]="s.title" class="w-full h-full object-cover" />
          } @else {
            <div class="w-full h-full bg-nostromo-surface"></div>
          }
        </div>

        <div class="absolute inset-0 bg-linear-to-r from-nostromo-bg via-nostromo-bg/70 to-transparent"></div>
        <div class="absolute inset-0 bg-linear-to-t from-nostromo-bg via-transparent to-nostromo-bg/30"></div>

        <div class="absolute bottom-0 left-0 right-0 px-(--tv-safe-x) pb-16 flex flex-col gap-4 max-w-3xl">
          @if (s.logoUrl) {
            <img [src]="s.logoUrl" [alt]="s.title" class="max-w-md max-h-32 object-contain object-left" />
          } @else {
            <h1 class="text-5xl font-bold text-nostromo-text leading-tight">{{ s.title }}</h1>
          }

          <div class="flex items-center gap-4 text-sm text-nostromo-text-muted">
            @if (s.firstAirYear) {
              <span class="font-medium">{{ s.firstAirYear }}</span>
            }
            @if (s.seasonCount) {
              <span>{{ s.seasonCount }} {{ s.seasonCount === 1 ? "temporada" : "temporadas" }}</span>
            }
            @if (s.rating) {
              <span class="flex items-center gap-1">
                <i class="pi pi-star-fill text-yellow-400"></i>
                {{ s.rating | number: "1.1-1" }}
              </span>
            }
            @if (s.genres?.length) {
              <span>{{ s.genres!.slice(0, 3).join(" · ") }}</span>
            }
          </div>

          @if (s.overview) {
            <p class="text-base text-nostromo-text-muted line-clamp-3 leading-relaxed">{{ s.overview }}</p>
          }

          <div class="flex items-center gap-4 mt-4">
            <button
              #playBtn
              class="tv-focusable flex items-center gap-3 px-10 py-4 bg-nostromo-primary text-nostromo-bg font-semibold rounded text-xl hover:bg-nostromo-primary-light transition-colors"
              tabindex="0"
              (click)="playClicked.emit()"
              (keydown.enter)="playClicked.emit()"
            >
              <i class="pi pi-play-circle text-2xl"></i>
              {{ playLabel() }}
            </button>
            <button
              class="tv-focusable flex items-center gap-2 px-6 py-4 bg-white/10 text-nostromo-text font-medium rounded text-lg hover:bg-white/20 backdrop-blur transition-colors"
              tabindex="0"
              (click)="myListClicked.emit()"
              (keydown.enter)="myListClicked.emit()"
            >
              <i class="pi pi-plus"></i>
              Mi Lista
            </button>
          </div>
        </div>
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeriesHeroComponent {
  readonly series = input.required<Series | null>();
  readonly playLabel = input<string>("Reproducir");
  readonly playClicked = output<void>();
  readonly myListClicked = output<void>();

  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);

  focusPlayButton(): void {
    const btn = this.host.nativeElement.querySelector("button.tv-focusable") as HTMLButtonElement | null;
    btn?.focus();
  }
}
