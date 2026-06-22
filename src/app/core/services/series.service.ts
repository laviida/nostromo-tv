import { Injectable, inject } from "@angular/core";
import { HttpClient, HttpParams } from "@angular/common/http";
import { Observable, map } from "rxjs";
import { environment } from "../../../environments/environment";
import { Series, Season, Episode } from "../../shared/models/series.model";
import { MediaItem } from "./media.service";

export interface SeriesQueryParams {
  q?: string;
  libraryId?: string;
  genre?: string;
  yearFrom?: number;
  yearTo?: number;
  sort?: "title" | "year" | "addedAt" | "rating";
  order?: "asc" | "desc";
  page?: number;
  pageSize?: number;
  limit?: number;
}

export interface SeriesListResponse {
  data: Series[];
  page?: number;
  pageSize?: number;
  total?: number;
  hasMore?: boolean;
}

export interface SeasonResponse extends Season {
  episodes: Episode[];
}

interface MediaListResponse {
  data: MediaItem[];
  nextCursor?: string | null;
  hasMore?: boolean;
  total?: number;
}

/**
 * `SeriesService` actúa como adaptador sobre el endpoint unificado `/media`
 * (el legacy `/series` está deprecated desde la API 0.6.0). Mapea respuestas
 * `MediaItem` → modelos `Series`/`Season`/`Episode` para que el resto de la
 * app no tenga que cambiar.
 */
@Injectable({ providedIn: "root" })
export class SeriesService {
  private readonly http = inject(HttpClient);
  private readonly mediaUrl = `${environment.apiUrl}/media`;

  list(params?: SeriesQueryParams): Observable<SeriesListResponse> {
    const httpParams = this.buildMediaParams(params);
    return this.http.get<MediaListResponse>(this.mediaUrl, { params: httpParams }).pipe(
      map((res) => ({
        data: (res.data ?? []).map((m) => this.toSeries(m)),
        total: res.total,
        hasMore: res.hasMore,
      })),
    );
  }

  get(id: string): Observable<Series> {
    return this.http
      .get<MediaItem & { seasons?: SeasonResponse[] }>(`${this.mediaUrl}/${id}`)
      .pipe(map((m) => this.toSeries(m, m.seasons)));
  }

  getSeason(id: string, seasonNumber: number): Observable<SeasonResponse> {
    return this.http.get<SeasonResponse>(`${this.mediaUrl}/${id}/seasons/${seasonNumber}`);
  }

  getByLibrary(libraryId: string, opts: { limit?: number; page?: number } = {}): Observable<SeriesListResponse> {
    return this.list({ libraryId, limit: opts.limit, page: opts.page });
  }

  private buildMediaParams(params?: SeriesQueryParams): HttpParams {
    let httpParams = new HttpParams().set("type", "series");
    if (!params) return httpParams.set("limit", "50");

    if (params.libraryId) httpParams = httpParams.set("libraryId", params.libraryId);
    if (params.q) httpParams = httpParams.set("q", params.q);
    if (params.genre) httpParams = httpParams.set("genre", params.genre);
    if (params.yearFrom !== undefined) httpParams = httpParams.set("yearFrom", String(params.yearFrom));
    if (params.yearTo !== undefined) httpParams = httpParams.set("yearTo", String(params.yearTo));
    if (params.sort) httpParams = httpParams.set("sort", params.sort);
    if (params.order) httpParams = httpParams.set("order", params.order);
    if (params.page !== undefined) httpParams = httpParams.set("page", String(params.page));

    // El backend acepta `limit` ≤ 200; sin `limit`/`pageSize` aplica default.
    const limit = params.limit ?? params.pageSize;
    if (limit !== undefined) {
      httpParams = httpParams.set("limit", String(Math.min(limit, 200)));
    }
    return httpParams;
  }

  private toSeries(m: MediaItem, seasons?: SeasonResponse[]): Series {
    return {
      id: m.id,
      libraryId: m.libraryId,
      title: m.title,
      originalTitle: null,
      overview: m.overview,
      firstAirYear: m.year,
      posterUrl: m.posterUrl,
      backdropUrl: m.backdropUrl,
      logoUrl: null,
      genres: m.genres,
      cast: m.cast ?? null,
      rating: m.rating,
      seasonCount: seasons?.length ?? 0,
      episodeCount: seasons?.reduce((acc, s) => acc + (s.episodeCount ?? 0), 0) ?? 0,
      metadataStatus: m.metadataStatus,
      tmdbId: m.tmdbId,
      seasons,
    };
  }
}
