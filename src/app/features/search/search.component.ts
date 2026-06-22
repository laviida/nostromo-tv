import { Component, ChangeDetectionStrategy, inject, signal, OnInit, DestroyRef } from "@angular/core";
import { ActivatedRoute, Router } from "@angular/router";
import { FormControl, ReactiveFormsModule } from "@angular/forms";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { debounceTime, distinctUntilChanged, forkJoin, of, catchError } from "rxjs";
import { FloatLabelModule } from "primeng/floatlabel";
import { InputTextModule } from "primeng/inputtext";
import { MediaService, MediaItem, MediaSearchParams } from "../../core/services/media.service";
import { SeriesService } from "../../core/services/series.service";
import { Series } from "../../shared/models/series.model";
import { PosterCardComponent } from "../../shared/ui/poster-card/poster-card.component";
import { CardItem, mediaToCard, seriesToCard } from "../../shared/models/card-item.model";

const YEARS: (number | null)[] = [null, 2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018];
const GENRES: (string | null)[] = [null, "Action", "Drama", "Comedy", "Thriller", "Sci-Fi", "Horror"];
const TYPES: { label: string; value: "all" | "movie" | "series" }[] = [
  { label: "Todo", value: "all" },
  { label: "Películas", value: "movie" },
  { label: "Series", value: "series" },
];

@Component({
  selector: "app-search",
  imports: [ReactiveFormsModule, FloatLabelModule, InputTextModule, PosterCardComponent],
  template: `
    <div class="tv-safe-area pt-20 min-h-screen flex flex-col gap-6">
      <!-- Search input -->
      <div class="flex items-center gap-4 w-full max-w-3xl">
        <i class="pi pi-search text-2xl text-nostromo-text-muted"></i>
        <p-floatlabel variant="on" class="flex-1">
          <input
            pInputText
            id="search-input"
            class="tv-focusable"
            tabindex="0"
            fluid
            [formControl]="searchControl"
            autocomplete="off"
          />
          <label for="search-input">Buscar películas, series, géneros…</label>
        </p-floatlabel>
      </div>

      <!-- Year filters -->
      <div class="flex flex-col gap-2">
        <span class="text-sm text-nostromo-text-subtle uppercase tracking-wider">Año</span>
        <div class="flex gap-2 flex-wrap">
          @for (y of years; track y ?? "all") {
            <button
              class="tv-focusable rounded-full text-sm font-medium transition-colors"
              [style.minWidth.px]="100"
              [style.minHeight.px]="80"
              [class.bg-nostromo-primary]="year() === y"
              [class.text-nostromo-bg]="year() === y"
              [class.bg-nostromo-surface-light]="year() !== y"
              [class.text-nostromo-text-muted]="year() !== y"
              tabindex="0"
              (click)="setYear(y)"
              (keydown.enter)="setYear(y)"
            >
              {{ y ?? "Todos" }}
            </button>
          }
        </div>
      </div>

      <!-- Genre filters -->
      <div class="flex flex-col gap-2">
        <span class="text-sm text-nostromo-text-subtle uppercase tracking-wider">Género</span>
        <div class="flex gap-2 flex-wrap">
          @for (g of genres; track g ?? "all") {
            <button
              class="tv-focusable px-5 rounded-full text-sm font-medium transition-colors"
              [style.minHeight.px]="80"
              [class.bg-nostromo-primary]="genre() === g"
              [class.text-nostromo-bg]="genre() === g"
              [class.bg-nostromo-surface-light]="genre() !== g"
              [class.text-nostromo-text-muted]="genre() !== g"
              tabindex="0"
              (click)="setGenre(g)"
              (keydown.enter)="setGenre(g)"
            >
              {{ g ?? "Todos" }}
            </button>
          }
        </div>
      </div>

      <!-- Type filters -->
      <div class="flex flex-col gap-2">
        <span class="text-sm text-nostromo-text-subtle uppercase tracking-wider">Tipo</span>
        <div class="flex gap-2 flex-wrap">
          @for (t of types; track t.value) {
            <button
              class="tv-focusable px-5 rounded-full text-sm font-medium transition-colors"
              [style.minHeight.px]="80"
              [class.bg-nostromo-primary]="kind() === t.value"
              [class.text-nostromo-bg]="kind() === t.value"
              [class.bg-nostromo-surface-light]="kind() !== t.value"
              [class.text-nostromo-text-muted]="kind() !== t.value"
              tabindex="0"
              (click)="setKind(t.value)"
              (keydown.enter)="setKind(t.value)"
            >
              {{ t.label }}
            </button>
          }
        </div>
      </div>

      <!-- Results -->
      <h2 class="text-xl font-semibold text-nostromo-text mt-4">Resultados</h2>
      @if (loading()) {
        <div class="flex flex-wrap gap-5">
          @for (i of skeletons; track i) {
            <div class="tv-skeleton rounded-lg" style="width: 180px; aspect-ratio: 2 / 3"></div>
          }
        </div>
      } @else if (results().length === 0) {
        <p class="text-nostromo-text-muted">No hay resultados.</p>
      } @else {
        <div class="flex flex-wrap gap-5">
          @for (card of results(); track card.kind + card.id) {
            <app-poster-card [item]="card" [width]="180" group="search-grid" (select)="onSelect($event)" />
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
export class SearchComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly mediaService = inject(MediaService);
  private readonly seriesService = inject(SeriesService);
  private readonly destroyRef = inject(DestroyRef);

  readonly searchControl = new FormControl<string>("", { nonNullable: true });
  readonly year = signal<number | null>(null);
  readonly genre = signal<string | null>(null);
  readonly kind = signal<"all" | "movie" | "series">("all");

  readonly results = signal<CardItem[]>([]);
  readonly loading = signal(false);

  readonly years = YEARS;
  readonly genres = GENRES;
  readonly types = TYPES;
  readonly skeletons = Array.from({ length: 12 });

  ngOnInit(): void {
    const initialQ = this.route.snapshot.queryParamMap.get("q") ?? "";
    if (initialQ) this.searchControl.setValue(initialQ, { emitEvent: false });

    this.searchControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((q) => {
        this.persistQuery(q);
        this.runSearch();
      });

    if (initialQ) this.runSearch();
  }

  setYear(y: number | null): void {
    this.year.set(y);
    this.runSearch();
  }

  setGenre(g: string | null): void {
    this.genre.set(g);
    this.runSearch();
  }

  setKind(k: "all" | "movie" | "series"): void {
    this.kind.set(k);
    this.runSearch();
  }

  onSelect(card: CardItem): void {
    void this.router.navigate(card.routerLink as unknown[]);
  }

  private persistQuery(q: string): void {
    this.router.navigate([], {
      queryParams: { q: q || null },
      queryParamsHandling: "merge",
      replaceUrl: true,
    });
  }

  private runSearch(): void {
    const q = this.searchControl.value.trim();
    const year = this.year() ?? undefined;
    const genre = this.genre() ?? undefined;
    const kind = this.kind();

    if (!q && !year && !genre && kind === "all") {
      this.results.set([]);
      return;
    }

    this.loading.set(true);

    const mediaParams: MediaSearchParams = { q, year, genre, pageSize: 50 };
    if (kind === "movie") mediaParams.type = "movie";

    const media$ =
      kind === "series"
        ? of({ data: [] as MediaItem[], nextCursor: null, hasMore: false, total: 0 })
        : this.mediaService
            .search(mediaParams)
            .pipe(catchError(() => of({ data: [] as MediaItem[], nextCursor: null, hasMore: false, total: 0 })));

    const series$ =
      kind === "movie"
        ? of({ data: [] as Series[], hasMore: false })
        : this.seriesService
            .list({ q, genre, yearFrom: year, yearTo: year, pageSize: 50 })
            .pipe(catchError(() => of({ data: [] as Series[], hasMore: false })));

    forkJoin([media$, series$]).subscribe(([mediaRes, seriesRes]) => {
      const movieCards = (mediaRes.data ?? []).filter((it) => !it.seriesId).map((item) => mediaToCard(item));
      const seriesCards = (seriesRes.data ?? []).map((s) => seriesToCard(s));
      this.results.set([...seriesCards, ...movieCards]);
      this.loading.set(false);
    });
  }
}
