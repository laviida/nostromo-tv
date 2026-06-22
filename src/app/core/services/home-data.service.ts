import { Injectable, inject } from "@angular/core";
import { Observable, forkJoin, of, switchMap, map, catchError } from "rxjs";
import { MediaService, MediaItem, PaginatedResponse } from "./media.service";
import { LibrariesService } from "./libraries.service";
import { SeriesService, SeriesListResponse } from "./series.service";
import { Library } from "../../shared/models/library.model";
import { CardItem, mediaToCard, seriesToCard } from "../../shared/models/card-item.model";

export interface HomeRow {
  id: string;
  title: string;
  items: CardItem[];
}

export interface HomeData {
  featured: MediaItem[];
  rows: HomeRow[];
}

/**
 * Orquesta la carga de la pantalla de inicio: hero (featured), "Continuar
 * viendo", "Añadido recientemente" y una fila por librería (películas + series).
 * Cada fuente es defensiva (`catchError → []`); las filas vacías se descartan.
 */
@Injectable({ providedIn: "root" })
export class HomeDataService {
  private readonly mediaService = inject(MediaService);
  private readonly librariesService = inject(LibrariesService);
  private readonly seriesService = inject(SeriesService);

  loadHome(): Observable<HomeData> {
    return forkJoin({
      featured: this.mediaService.getFeatured().pipe(catchError(() => of<MediaItem[]>([]))),
      continueWatching: this.mediaService.getContinueWatching().pipe(catchError(() => of<MediaItem[]>([]))),
      recentlyAdded: this.mediaService.getRecentlyAdded().pipe(catchError(() => of<MediaItem[]>([]))),
      libraries: this.librariesService.list().pipe(catchError(() => of<Library[]>([]))),
    }).pipe(
      switchMap((base) => {
        const libraryRows$ = base.libraries.length
          ? forkJoin(base.libraries.map((lib) => this.buildLibraryRow(lib)))
          : of<HomeRow[]>([]);

        return libraryRows$.pipe(
          map((libraryRows) => {
            const rows: HomeRow[] = [];

            if (base.continueWatching.length) {
              rows.push({
                id: "continue-watching",
                title: "Continuar viendo",
                items: base.continueWatching.map((m) => mediaToCard(m)),
              });
            }

            if (base.recentlyAdded.length) {
              rows.push({
                id: "recently-added",
                title: "Añadido recientemente",
                items: base.recentlyAdded.map((m) => mediaToCard(m)),
              });
            }

            for (const row of libraryRows) {
              if (row.items.length) rows.push(row);
            }

            return { featured: base.featured, rows };
          }),
        );
      }),
    );
  }

  private buildLibraryRow(library: Library): Observable<HomeRow> {
    const media$ = this.mediaService
      .getByLibrary(library.id, { limit: 20, excludeEpisodes: true })
      .pipe(catchError(() => of<PaginatedResponse>({ data: [], nextCursor: null, hasMore: false, total: 0 })));
    const series$ = this.seriesService
      .getByLibrary(library.id, { limit: 20 })
      .pipe(catchError(() => of<SeriesListResponse>({ data: [], hasMore: false })));

    return forkJoin([media$, series$]).pipe(
      map(([mediaRes, seriesRes]) => {
        const movies = (mediaRes.data ?? []).filter((it) => !it.seriesId).map((m) => mediaToCard(m));
        const series = (seriesRes.data ?? []).map((s) => seriesToCard(s));
        return {
          id: `library-${library.id}`,
          title: library.name,
          items: [...series, ...movies],
        };
      }),
    );
  }
}
