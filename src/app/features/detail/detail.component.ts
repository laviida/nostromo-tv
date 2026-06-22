import {
  Component,
  ChangeDetectionStrategy,
  inject,
  signal,
  OnInit,
  DestroyRef,
  ElementRef,
  afterNextRender,
} from "@angular/core";
import { ActivatedRoute, Router } from "@angular/router";
import { DecimalPipe } from "@angular/common";
import { catchError, of } from "rxjs";
import { MediaService, MediaItem } from "../../core/services/media.service";
import { PlaybackService } from "../../core/services/playback.service";
import { CollectionsService } from "../../core/services/collections.service";
import { TvKeyRouterService } from "../../core/services/tv-key-router.service";
import { TvNavigationService } from "../../core/services/tv-navigation.service";
import { TvFocusableDirective } from "../../core/directives/tv-focusable.directive";

@Component({
  selector: "app-detail",
  imports: [DecimalPipe, TvFocusableDirective],
  template: `
    @if (media(); as item) {
      <div class="relative min-h-screen">
        <!-- Backdrop -->
        <div class="absolute inset-0">
          @if (item.backdropUrl) {
            <img [src]="item.backdropUrl" [alt]="item.title" class="w-full h-full object-cover" />
          } @else {
            <div class="w-full h-full bg-nostromo-surface"></div>
          }
        </div>

        <!-- Gradient Overlays -->
        <div class="absolute inset-0 bg-linear-to-r from-nostromo-bg via-nostromo-bg/80 to-transparent"></div>
        <div class="absolute inset-0 bg-linear-to-t from-nostromo-bg via-nostromo-bg/40 to-transparent"></div>

        <!-- Content -->
        <div
          class="relative z-10 flex justify-start items-end min-h-screen px-(--tv-safe-x) pb-(--tv-safe-y) pt-24 gap-10"
        >
          <!-- Poster 2:3 -->
          @if (item.posterUrl) {
            <img
              [src]="item.posterUrl"
              [alt]="item.title"
              class="hidden lg:block w-72 aspect-[2/3] object-cover rounded-xl shadow-2xl shrink-0"
            />
          }

          <div class="max-w-3xl flex flex-col gap-5">
            <!-- Title -->
            <h1 class="text-5xl font-bold text-nostromo-text leading-tight">{{ item.title }}</h1>

            <!-- Meta info -->
            <div class="flex items-center gap-4 text-base text-nostromo-text-muted">
              @if (item.year) {
                <span class="font-medium">{{ item.year }}</span>
              }
              @if (item.rating) {
                <span class="flex items-center gap-1">
                  <i class="pi pi-star-fill text-yellow-400"></i>
                  {{ item.rating | number: "1.1-1" }}
                </span>
              }
              @if (item.duration) {
                <span>{{ formatDuration(item.duration) }}</span>
              }
              @if (item.resolution) {
                <span class="tv-badge tv-badge-primary text-xs">{{ item.resolution }}</span>
              }
            </div>

            <!-- Genres -->
            @if (item.genres?.length) {
              <div class="flex items-center gap-2 flex-wrap">
                @for (genre of item.genres; track genre) {
                  <span
                    class="px-3 py-1 rounded-full text-xs font-medium bg-nostromo-surface-light text-nostromo-text-muted border border-nostromo-border"
                  >
                    {{ genre }}
                  </span>
                }
              </div>
            }

            <!-- Overview -->
            @if (item.overview) {
              <p class="text-lg text-nostromo-text-muted leading-relaxed max-w-2xl line-clamp-4">
                {{ item.overview }}
              </p>
            }

            <!-- Cast -->
            @if (item.cast?.length) {
              <div class="flex flex-col gap-1">
                <span class="text-sm text-nostromo-text-subtle">Reparto</span>
                <span class="text-sm text-nostromo-text-muted">{{ item.cast!.slice(0, 6).join(", ") }}</span>
              </div>
            }

            <!-- Director -->
            @if (item.director) {
              <div class="flex flex-col gap-1">
                <span class="text-sm text-nostromo-text-subtle">Director</span>
                <span class="text-sm text-nostromo-text-muted">{{ item.director }}</span>
              </div>
            }

            <!-- Action Buttons -->
            <div class="flex items-center gap-4 mt-4 flex-wrap">
              <button
                tvFocusable
                class="flex items-center gap-3 px-10 py-4 min-h-[80px] bg-nostromo-primary text-nostromo-bg font-semibold rounded text-xl hover:bg-nostromo-primary-light transition-colors"
                (click)="play()"
              >
                <i class="pi pi-play-circle text-2xl"></i>
                {{ resumeAt() > 0 ? "Reanudar" : "Reproducir" }}
              </button>

              @if (resumeAt() > 0) {
                <button
                  tvFocusable
                  class="flex items-center gap-3 px-8 py-4 min-h-[80px] bg-white/10 text-nostromo-text font-medium rounded text-lg hover:bg-white/20 backdrop-blur transition-colors"
                  (click)="playFromStart()"
                >
                  <i class="pi pi-replay text-xl"></i>
                  Desde el inicio
                </button>
              }

              <button
                tvFocusable
                class="flex items-center gap-2 px-6 py-4 min-h-[80px] bg-white/10 text-nostromo-text font-medium rounded text-lg hover:bg-white/20 backdrop-blur transition-colors"
                (click)="toggleWatchlist()"
              >
                <i class="pi" [class.pi-plus]="!inWatchlist()" [class.pi-check]="inWatchlist()"></i>
                Mi Lista
              </button>

              <button
                tvFocusable
                class="flex items-center gap-2 px-6 py-4 min-h-[80px] bg-white/10 text-nostromo-text font-medium rounded text-lg hover:bg-white/20 backdrop-blur transition-colors"
                (click)="toggleFavorite()"
              >
                <i class="pi" [class.pi-heart]="!isFavorite()" [class.pi-heart-fill]="isFavorite()"></i>
                Favorito
              </button>
            </div>
          </div>
        </div>
      </div>
    }

    <!-- Loading -->
    @if (loading()) {
      <div class="flex items-center justify-center h-screen bg-nostromo-bg">
        <div class="tv-skeleton w-64 h-8 rounded"></div>
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly mediaService = inject(MediaService);
  private readonly playbackService = inject(PlaybackService);
  private readonly collections = inject(CollectionsService);
  private readonly keyRouter = inject(TvKeyRouterService);
  private readonly tvNav = inject(TvNavigationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly media = signal<MediaItem | null>(null);
  readonly loading = signal(true);
  readonly resumeAt = signal(0);
  readonly inWatchlist = signal(false);
  readonly isFavorite = signal(false);

  constructor() {
    this.keyRouter.pushBackHandler(() => {
      history.back();
      return true;
    }, this.destroyRef);

    afterNextRender(() => this.focusPlay());
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get("id");
    if (!id) {
      this.router.navigate(["/"]);
      return;
    }
    this.mediaService.getById(id).subscribe({
      next: (item) => {
        if (item.seriesId) {
          this.router.navigate(["/series", item.seriesId], { replaceUrl: true });
          return;
        }
        this.media.set(item);
        this.inWatchlist.set(item.isWatchlist);
        this.isFavorite.set(item.isFavorite);
        this.loading.set(false);
        this.loadProgress(item.id);
        queueMicrotask(() => this.focusPlay());
      },
      error: () => {
        this.loading.set(false);
        this.router.navigate(["/"]);
      },
    });
  }

  play(): void {
    const item = this.media();
    if (item) this.router.navigate(["/player", item.id]);
  }

  playFromStart(): void {
    const item = this.media();
    if (item) this.router.navigate(["/player", item.id], { queryParams: { restart: 1 } });
  }

  toggleWatchlist(): void {
    const item = this.media();
    if (!item) return;
    const previous = this.inWatchlist();
    this.inWatchlist.set(!previous); // optimista
    this.collections.toggleWatchlist(item.id, previous).subscribe({
      next: (state) => this.inWatchlist.set(state),
      error: () => this.inWatchlist.set(previous), // rollback
    });
  }

  toggleFavorite(): void {
    const item = this.media();
    if (!item) return;
    const previous = this.isFavorite();
    this.isFavorite.set(!previous); // optimista
    this.collections.toggleFavorite(item.id, previous).subscribe({
      next: (state) => this.isFavorite.set(state),
      error: () => this.isFavorite.set(previous), // rollback
    });
  }

  formatDuration(minutes: number): string {
    const h = Math.floor(minutes / 60);
    const m = Math.round(minutes % 60);
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  }

  private loadProgress(id: string): void {
    this.playbackService
      .getProgress(id)
      .pipe(catchError(() => of(null)))
      .subscribe((p) => {
        if (p?.currentTime && p.currentTime > 5 && !p.completed) {
          this.resumeAt.set(p.currentTime);
        }
      });
  }

  private focusPlay(): void {
    const btn = this.host.nativeElement.querySelector<HTMLElement>("button.tv-focusable");
    if (btn) this.tvNav.setFocus(btn);
  }
}
