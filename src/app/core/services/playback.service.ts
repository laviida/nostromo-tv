import { Injectable, inject } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { Observable, of, switchMap, from, concatMap, toArray, map, catchError } from "rxjs";
import { environment } from "../../../environments/environment";
import { SeriesService } from "./series.service";
import { Episode } from "../../shared/models/series.model";

export interface PlaybackProgress {
  mediaId: string;
  currentTime: number;
  duration: number;
  completed: boolean;
  updatedAt: string;
}

@Injectable({ providedIn: "root" })
export class PlaybackService {
  private readonly http = inject(HttpClient);
  private readonly seriesService = inject(SeriesService);
  private readonly baseUrl = `${environment.apiUrl}/playback`;

  reportProgress(mediaId: string, currentTime: number, duration: number): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/progress`, {
      mediaId,
      currentTime,
      duration,
    });
  }

  getProgress(mediaId: string): Observable<PlaybackProgress> {
    return this.http.get<PlaybackProgress>(`${this.baseUrl}/progress/${mediaId}`);
  }

  /**
   * Resolves the first not-yet-watched episode of a series.
   * Walks seasons in order, fetching each season's episodes lazily, and
   * returns the first episode whose progress fraction is below 0.9.
   * Falls back to the very first episode of the first season if all are watched.
   */
  getFirstUnwatchedEpisode(seriesId: string): Observable<Episode | null> {
    return this.seriesService.get(seriesId).pipe(
      switchMap((series) => {
        const seasons = (series.seasons ?? [])
          .filter((s) => s.seasonNumber > 0)
          .sort((a, b) => a.seasonNumber - b.seasonNumber);
        if (seasons.length === 0) return of<Episode | null>(null);

        return from(seasons).pipe(
          concatMap((season) =>
            this.seriesService.getSeason(seriesId, season.seasonNumber).pipe(
              map((s) => s.episodes ?? []),
              catchError(() => of<Episode[]>([])),
            ),
          ),
          toArray(),
          map((seasonsEpisodes) => {
            const allEpisodes = seasonsEpisodes.flat();
            for (const ep of allEpisodes) {
              const dur = ep.durationSeconds ?? 0;
              const prog = ep.progressSeconds ?? 0;
              const ratio = dur > 0 ? prog / dur : 0;
              if (ratio < 0.9) return ep;
            }
            return allEpisodes[0] ?? null;
          }),
        );
      }),
    );
  }
}
