import { Component, ChangeDetectionStrategy, inject, signal, OnInit, DestroyRef } from "@angular/core";
import { ActivatedRoute, Router } from "@angular/router";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { forkJoin, of, catchError } from "rxjs";
import { MediaService, MediaItem } from "../../core/services/media.service";
import { LibrariesService } from "../../core/services/libraries.service";
import { SeriesService } from "../../core/services/series.service";
import { Series } from "../../shared/models/series.model";
import { PosterCardComponent } from "../../shared/ui/poster-card/poster-card.component";
import { CardItem, mediaToCard, seriesToCard } from "../../shared/models/card-item.model";

@Component({
  selector: "app-browse",
  imports: [PosterCardComponent],
  template: `
    <div class="tv-safe-area pt-20 min-h-screen">
      <h1 class="text-3xl font-bold text-nostromo-text mb-6">{{ pageTitle() }}</h1>

      <div class="flex flex-wrap gap-5">
        @for (card of cards(); track card.kind + card.id) {
          <app-poster-card [item]="card" [width]="180" group="browse-grid" (select)="onSelect($event)" />
        }
      </div>

      @if (!loading() && !cards().length) {
        <div class="flex flex-col items-center justify-center py-20">
          <i class="pi pi-video text-5xl text-nostromo-text-subtle mb-4"></i>
          <p class="text-lg text-nostromo-text-muted">No hay contenido disponible</p>
        </div>
      }

      @if (loading()) {
        <div class="flex flex-wrap gap-5">
          @for (i of skeletons; track i) {
            <div class="tv-skeleton rounded-lg" style="width: 180px; aspect-ratio: 2 / 3"></div>
          }
        </div>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BrowseComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly mediaService = inject(MediaService);
  private readonly librariesService = inject(LibrariesService);
  private readonly seriesService = inject(SeriesService);
  private readonly destroyRef = inject(DestroyRef);

  readonly cards = signal<CardItem[]>([]);
  readonly loading = signal(true);
  readonly pageTitle = signal("Explorar");
  readonly skeletons = Array.from({ length: 14 });

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const libraryId = params.get("libraryId");
      this.cards.set([]);
      if (!libraryId) {
        this.loading.set(false);
        return;
      }
      this.loadLibrary(libraryId);
    });
  }

  onSelect(card: CardItem): void {
    void this.router.navigate(card.routerLink as unknown[]);
  }

  private loadLibrary(libraryId: string): void {
    this.loading.set(true);

    this.librariesService
      .list()
      .pipe(catchError(() => of([])))
      .subscribe((libs) => {
        const lib = libs.find((l) => l.id === libraryId);
        if (lib) this.pageTitle.set(lib.name);
      });

    const items$ = this.mediaService
      .getByLibrary(libraryId, { limit: 100, excludeEpisodes: true })
      .pipe(catchError(() => of({ data: [] as MediaItem[], nextCursor: null, hasMore: false, total: 0 })));
    const series$ = this.seriesService
      .getByLibrary(libraryId, { limit: 100 })
      .pipe(catchError(() => of({ data: [] as Series[], hasMore: false })));

    forkJoin([items$, series$]).subscribe({
      next: ([itemsRes, seriesRes]) => {
        const movies = (itemsRes.data ?? []).filter((it) => !it.seriesId);
        const series = seriesRes.data ?? [];

        const seriesCards = series.map((s) => seriesToCard(s));
        const movieCards = movies.map((m) => mediaToCard(m));

        this.cards.set([...seriesCards, ...movieCards]);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
