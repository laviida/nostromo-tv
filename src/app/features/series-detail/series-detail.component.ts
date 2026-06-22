import {
  Component,
  ChangeDetectionStrategy,
  inject,
  signal,
  OnInit,
  viewChild,
  computed,
  DestroyRef,
  ElementRef,
  afterNextRender,
} from "@angular/core";
import { ActivatedRoute, Router } from "@angular/router";
import { catchError, of } from "rxjs";
import { SeriesService } from "../../core/services/series.service";
import { PlaybackService } from "../../core/services/playback.service";
import { CollectionsService } from "../../core/services/collections.service";
import { TvKeyRouterService } from "../../core/services/tv-key-router.service";
import { TvNavigationService } from "../../core/services/tv-navigation.service";
import { Series, Season, Episode } from "../../shared/models/series.model";
import { SeriesHeroComponent } from "./components/series-hero.component";
import { SeasonSelectorComponent } from "./components/season-selector.component";
import { EpisodeListItemComponent } from "./components/episode-list-item.component";

@Component({
  selector: "app-series-detail",
  imports: [SeriesHeroComponent, SeasonSelectorComponent, EpisodeListItemComponent],
  template: `
    @if (series(); as s) {
      <app-series-hero
        #hero
        [series]="s"
        [playLabel]="playLabel()"
        (playClicked)="playFirstUnwatched()"
        (myListClicked)="toggleMyList()"
      />

      @if (seasons().length) {
        <div class="-mt-4 relative z-10">
          <app-season-selector
            [seasons]="seasons()"
            [selected]="selectedSeason()"
            (seasonChange)="onSeasonChange($event)"
          />
        </div>
      }

      <div class="px-(--tv-safe-x) pb-(--tv-safe-y) pt-4 flex flex-col gap-2">
        @if (loadingSeason()) {
          @for (i of episodeSkeletons; track i) {
            <div class="tv-skeleton w-full h-[120px] rounded-lg"></div>
          }
        } @else {
          @for (ep of episodes(); track ep.id) {
            <app-episode-list-item [episode]="ep" (play)="playEpisode(ep)" />
          }
          @if (!episodes().length) {
            <p class="text-nostromo-text-muted text-center py-8">No hay episodios disponibles.</p>
          }
        }
      </div>
    } @else if (loading()) {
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
export class SeriesDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly seriesService = inject(SeriesService);
  private readonly playbackService = inject(PlaybackService);
  private readonly collections = inject(CollectionsService);
  private readonly keyRouter = inject(TvKeyRouterService);
  private readonly tvNav = inject(TvNavigationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly hero = viewChild<SeriesHeroComponent>("hero");

  readonly series = signal<Series | null>(null);
  readonly seasons = signal<Season[]>([]);
  readonly episodes = signal<Episode[]>([]);
  readonly selectedSeason = signal<number>(1);
  readonly loading = signal(true);
  readonly loadingSeason = signal(false);
  readonly firstUnwatched = signal<Episode | null>(null);
  readonly inWatchlist = signal(false);
  readonly episodeSkeletons = Array.from({ length: 6 });

  readonly playLabel = computed(() => {
    const ep = this.firstUnwatched();
    if (ep) return `Reproducir T${ep.seasonNumber}E${ep.episodeNumber}`;
    return "Reproducir T1E1";
  });

  constructor() {
    this.keyRouter.pushBackHandler(() => {
      history.back();
      return true;
    }, this.destroyRef);

    afterNextRender(() => this.focusHero());
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get("id");
    if (!id) {
      this.router.navigate(["/"]);
      return;
    }
    this.loadSeries(id);
  }

  onSeasonChange(seasonNumber: number): void {
    this.selectedSeason.set(seasonNumber);
    const s = this.series();
    if (!s) return;
    this.loadSeason(s.id, seasonNumber);
  }

  playFirstUnwatched(): void {
    const ep = this.firstUnwatched();
    if (ep) {
      this.router.navigate(["/player", ep.id]);
      return;
    }
    const first = this.episodes()[0];
    if (first) this.router.navigate(["/player", first.id]);
  }

  playEpisode(ep: Episode): void {
    this.router.navigate(["/player", ep.id]);
  }

  toggleMyList(): void {
    const s = this.series();
    if (!s) return;
    const previous = this.inWatchlist();
    this.inWatchlist.set(!previous); // optimista
    this.collections.toggleWatchlist(s.id, previous).subscribe({
      next: (state) => this.inWatchlist.set(state),
      error: () => this.inWatchlist.set(previous), // rollback
    });
  }

  private focusHero(): void {
    const hero = this.hero();
    if (hero) {
      hero.focusPlayButton();
    } else {
      this.tvNav.focusFirst(this.host.nativeElement);
    }
  }

  private loadSeries(id: string): void {
    this.loading.set(true);
    this.seriesService
      .get(id)
      .pipe(catchError(() => of(null)))
      .subscribe((series) => {
        if (!series) {
          this.loading.set(false);
          this.router.navigate(["/"]);
          return;
        }

        const seasons = (series.seasons ?? [])
          .filter((s) => s.seasonNumber > 0)
          .sort((a, b) => a.seasonNumber - b.seasonNumber);
        this.series.set(series);
        this.seasons.set(seasons);
        this.loading.set(false);

        const initialSeason = seasons[0]?.seasonNumber ?? 1;
        this.selectedSeason.set(initialSeason);
        if (seasons.length) this.loadSeason(series.id, initialSeason);
        queueMicrotask(() => this.focusHero());

        this.playbackService
          .getFirstUnwatchedEpisode(series.id)
          .pipe(catchError(() => of(null)))
          .subscribe((ep) => {
            if (ep) {
              this.firstUnwatched.set(ep);
              if (ep.seasonNumber !== this.selectedSeason()) {
                this.selectedSeason.set(ep.seasonNumber);
                this.loadSeason(series.id, ep.seasonNumber);
              }
            }
          });
      });
  }

  private loadSeason(seriesId: string, seasonNumber: number): void {
    this.loadingSeason.set(true);
    this.episodes.set([]);
    this.seriesService
      .getSeason(seriesId, seasonNumber)
      .pipe(catchError(() => of(null)))
      .subscribe((season) => {
        this.episodes.set(season?.episodes ?? []);
        this.loadingSeason.set(false);
      });
  }
}
