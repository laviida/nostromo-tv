import { Component, ChangeDetectionStrategy, input, output, signal, computed } from "@angular/core";
import { NgOptimizedImage, DecimalPipe } from "@angular/common";
import { TvFocusableDirective } from "../../../core/directives/tv-focusable.directive";
import { CardItem } from "../../models/card-item.model";

/**
 * Tarjeta de póster 2:3 navegable por D-pad. Muestra overlay con título/año/rating
 * al recibir foco, badge de calidad (4K/HD) y barra de progreso de visionado.
 */
@Component({
  selector: "app-poster-card",
  imports: [NgOptimizedImage, DecimalPipe, TvFocusableDirective],
  template: `
    <div
      tvFocusable
      [tvFocusableGroup]="group()"
      class="relative shrink-0 rounded-lg overflow-hidden bg-nostromo-surface cursor-pointer"
      [style.width.px]="width()"
      (focusEnter)="onFocus()"
      (blur)="focused.set(false)"
      (click)="select.emit(item())"
    >
      <div class="relative w-full bg-nostromo-surface-light" [style.aspect-ratio]="'2 / 3'">
        @if (item().posterUrl; as poster) {
          <img
            [ngSrc]="poster"
            [alt]="item().title"
            [width]="width()"
            [height]="posterHeight()"
            class="w-full h-full object-cover"
          />
        } @else {
          <div class="absolute inset-0 flex items-center justify-center">
            <i class="pi pi-video text-4xl text-nostromo-text-subtle"></i>
          </div>
        }

        <!-- Badge de calidad -->
        @if (item().badge; as badge) {
          <span class="absolute top-2 left-2 tv-badge tv-badge-primary">{{ badge }}</span>
        }

        <!-- Overlay al foco -->
        @if (focused()) {
          <div
            class="absolute inset-0 flex flex-col justify-end p-3 bg-linear-to-t from-black/90 via-black/30 to-transparent"
          >
            <h3 class="text-sm font-semibold text-white line-clamp-2">{{ item().title }}</h3>
            <div class="flex items-center gap-2 text-xs text-nostromo-text-muted mt-1">
              @if (item().year) {
                <span>{{ item().year }}</span>
              }
              @if (item().rating) {
                <span class="flex items-center gap-1">
                  <i class="pi pi-star-fill text-yellow-400"></i>
                  {{ item().rating | number: "1.1-1" }}
                </span>
              }
            </div>
          </div>
        }

        <!-- Barra de progreso -->
        @if (progress() > 0) {
          <div class="tv-progress absolute bottom-0 left-0 right-0 rounded-none">
            <div class="tv-progress-bar" [style.width.%]="progress()"></div>
          </div>
        }
      </div>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PosterCardComponent {
  readonly item = input.required<CardItem>();
  readonly width = input<number>(200);
  readonly group = input<string | undefined>(undefined);

  readonly select = output<CardItem>();
  readonly focusEnter = output<CardItem>();

  readonly focused = signal(false);
  readonly posterHeight = computed(() => Math.round(this.width() * 1.5));
  readonly progress = computed(() => this.item().progress ?? 0);

  onFocus(): void {
    this.focused.set(true);
    this.focusEnter.emit(this.item());
  }
}
