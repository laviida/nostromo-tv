import { Injectable, inject } from "@angular/core";
import { HttpClient, HttpParams } from "@angular/common/http";
import { Observable } from "rxjs";
import { environment } from "../../../environments/environment";

export interface MediaItem {
  id: string;
  title: string;
  overview: string | null;
  year: number | null;
  rating: number | null;
  genres: string[] | null;
  cast: string[] | null;
  director: string | null;
  posterUrl: string | null;
  backdropUrl: string | null;
  logoUrl?: string | null;
  tmdbId: number | null;
  type: "movie" | "series" | "episode";
  duration: number | null;
  size: number | null;
  videoCodec: string | null;
  audioCodec: string | null;
  resolution: string | null;
  isFavorite: boolean;
  isWatchlist: boolean;
  addedAt: string;
  libraryId: string;
  seriesId?: string | null;
  seasonId?: string | null;
  seasonNumber?: number | null;
  episodeNumber?: number | null;
  episodeTitle?: string | null;
  metadataStatus?: "pending" | "in_progress" | "done" | "failed" | "not_found";
}

export interface PaginatedResponse {
  data: MediaItem[];
  nextCursor: string | null;
  hasMore: boolean;
  total: number;
}

export interface MediaQueryParams {
  limit?: number;
  cursor?: string;
  search?: string;
  genre?: string;
  type?: "movie" | "series" | "episode";
  year?: number;
  quality?: string;
  libraryId?: string;
  sort?: "addedAt" | "title" | "year" | "rating" | "runtime" | "releaseDate";
  order?: "ASC" | "DESC";
}

export interface MediaSearchParams {
  q?: string;
  year?: number;
  yearFrom?: number;
  yearTo?: number;
  genre?: string;
  type?: "movie" | "episode" | "music" | "other";
  libraryId?: string;
  hasMetadata?: boolean;
  sort?: "title" | "year" | "addedAt" | "rating";
  order?: "asc" | "desc";
  page?: number;
  pageSize?: number;
}

export interface MediaByLibraryOpts {
  limit?: number;
  page?: number;
  type?: "movie" | "episode";
  excludeEpisodes?: boolean;
}

@Injectable({ providedIn: "root" })
export class MediaService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/media`;

  getFeatured(): Observable<MediaItem[]> {
    return this.http.get<MediaItem[]>(`${this.baseUrl}/featured`);
  }

  getContinueWatching(): Observable<MediaItem[]> {
    return this.http.get<MediaItem[]>(`${this.baseUrl}/continue-watching`);
  }

  getRecentlyAdded(): Observable<MediaItem[]> {
    return this.http.get<MediaItem[]>(`${this.baseUrl}/recently-added`);
  }

  getGenres(): Observable<string[]> {
    return this.http.get<string[]>(`${this.baseUrl}/genres`);
  }

  getByGenre(genre: string): Observable<PaginatedResponse> {
    return this.http.get<PaginatedResponse>(`${this.baseUrl}/genre/${encodeURIComponent(genre)}`);
  }

  getById(id: string): Observable<MediaItem> {
    return this.http.get<MediaItem>(`${this.baseUrl}/${id}`);
  }

  getAll(params?: MediaQueryParams): Observable<PaginatedResponse> {
    return this.http.get<PaginatedResponse>(this.baseUrl, { params: this.toHttpParams(params) });
  }

  search(filters: MediaSearchParams): Observable<PaginatedResponse> {
    return this.http.get<PaginatedResponse>(this.baseUrl, { params: this.toHttpParams(filters) });
  }

  getByLibrary(libraryId: string, opts: MediaByLibraryOpts = {}): Observable<PaginatedResponse> {
    const params: Record<string, string | number | boolean> = { libraryId };
    if (opts.limit !== undefined) params["pageSize"] = opts.limit;
    if (opts.page !== undefined) params["page"] = opts.page;
    if (opts.type) params["type"] = opts.type;
    if (opts.excludeEpisodes) params["type"] = "movie";
    return this.http.get<PaginatedResponse>(this.baseUrl, { params: this.toHttpParams(params) });
  }

  private toHttpParams(input?: Record<string, unknown> | object): HttpParams {
    let params = new HttpParams();
    if (!input) return params;
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (v !== undefined && v !== null && v !== "") {
        params = params.set(k, String(v));
      }
    }
    return params;
  }
}
