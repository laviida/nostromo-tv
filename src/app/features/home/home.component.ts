import {
  Component,
  ChangeDetectionStrategy,
  inject,
  signal,
  computed,
  OnInit,
  DestroyRef,
  ElementRef,
  afterNextRender,
} from "@angular/core";
import { Router } from "@angular/router";
import { HomeDataService, HomeRow } from "../../core/services/home-data.service";
import { MediaItem } from "../../core/services/media.service";
import { CollectionsService } from "../../core/services/collections.service";
import { TvNavigationService } from "../../core/services/tv-navigation.service";
import { HeroBannerComponent } from "../../shared/ui/hero-banner/hero-banner.component";
import { MediaRowComponent } from "../../shared/ui/media-row/media-row.component";
import { RowSkeletonComponent } from "../../shared/ui/row-skeleton/row-skeleton.component";
import { CardItem } from "../../shared/models/card-item.model";

@Component({
  selector: "app-home",
  imports: [HeroBannerComponent, MediaRowComponent, RowSkeletonComponent],
  template: `
    @if (currentHero(); as hero) {
      <app-hero-banner
        [item]="hero"
        [inMyList]="heroInMyList()"
        (play)="onPlay($event)"
        (moreInfo)="onMoreInfo($event)"
        (toggleMyList)="onToggleMyList($event)"
      />
    }

    <div class="flex flex-col gap-2 pb-16 -mt-24 relative z-10">
      @if (loading()) {
        <app-row-skeleton />
        <app-row-skeleton />
        <app-row-skeleton />
      } @else {
        @for (row of rows(); track row.id) {
          <app-media-row [title]="row.title" [items]="row.items" [rowId]="row.id" (selectItem)="onSelect($event)" />
        }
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
export class HomeComponent implements OnInit {
  private readonly homeData = inject(HomeDataService);
  private readonly collections = inject(CollectionsService);
  private readonly router = inject(Router);
  private readonly tvNav = inject(TvNavigationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly loading = signal(true);
  readonly featured = signal<MediaItem[]>([]);
  readonly rows = signal<HomeRow[]>([]);
  readonly heroIndex = signal(0);
  readonly heroInMyList = signal(false);

  readonly currentHero = computed<MediaItem | null>(() => {
    const list = this.featured();
    if (!list.length) return null;
    return list[this.heroIndex() % list.length];
  });

  /** El hero solo rota mientras el foco esté en él (o sin foco aún). */
  private readonly heroActive = computed(() => {
    const el = this.tvNav.focusedElement();
    return !el || !!el.closest("app-hero-banner");
  });

  constructor() {
    afterNextRender(() => this.startHeroRotation());
  }

  ngOnInit(): void {
    this.homeData.loadHome().subscribe({
      next: ({ featured, rows }) => {
        this.featured.set(featured);
        this.rows.set(rows);
        this.loading.set(false);
        this.syncHeroWatchlist();
        queueMicrotask(() => this.focusHero());
      },
      error: () => this.loading.set(false),
    });
  }

  onPlay(media: MediaItem): void {
    this.navigateTo(media);
  }

  onMoreInfo(media: MediaItem): void {
    this.navigateTo(media);
  }

  onSelect(card: CardItem): void {
    void this.router.navigate(card.routerLink as unknown[]);
  }

  onToggleMyList(media: MediaItem): void {
    const current = this.heroInMyList();
    this.heroInMyList.set(!current);
    this.collections.toggleWatchlist(media.id, current).subscribe({
      next: (added) => this.heroInMyList.set(added),
      error: () => this.heroInMyList.set(current),
    });
  }

  private navigateTo(media: MediaItem): void {
    const isSeries = media.type === "series";
    void this.router.navigate(isSeries ? ["/series", media.id] : ["/detail", media.id]);
  }

  private startHeroRotation(): void {
    const id = setInterval(() => {
      if (this.featured().length > 1 && this.heroActive()) {
        this.heroIndex.update((i) => i + 1);
        this.syncHeroWatchlist();
      }
    }, 10_000);
    this.destroyRef.onDestroy(() => clearInterval(id));
  }

  private syncHeroWatchlist(): void {
    this.heroInMyList.set(!!this.currentHero()?.isWatchlist);
  }

  private focusHero(): void {
    this.tvNav.focusFirst(this.host.nativeElement);
  }
}
