import { Injectable, inject } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { Observable, map, catchError, of } from "rxjs";
import { environment } from "../../../environments/environment";
import { MediaItem } from "./media.service";

/**
 * Gestiona las colecciones de sistema del usuario (watchlist y favoritos) contra
 * los endpoints idempotentes de `/collections`. Todas las mutaciones derivan el
 * usuario del JWT (no se envía `userId`).
 */
@Injectable({ providedIn: "root" })
export class CollectionsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/collections`;

  // === Watchlist ===

  getWatchlist(): Observable<MediaItem[]> {
    return this.http.get<MediaItem[]>(`${this.baseUrl}/watchlist`).pipe(catchError(() => of<MediaItem[]>([])));
  }

  addToWatchlist(mediaId: string): Observable<boolean> {
    return this.http.post<void>(`${this.baseUrl}/watchlist/${encodeURIComponent(mediaId)}`, {}).pipe(
      map(() => true),
      catchError(() => of(false)),
    );
  }

  removeFromWatchlist(mediaId: string): Observable<boolean> {
    return this.http.delete<void>(`${this.baseUrl}/watchlist/${encodeURIComponent(mediaId)}`).pipe(
      map(() => false),
      catchError(() => of(true)),
    );
  }

  /** Alterna la pertenencia a la watchlist. Devuelve el nuevo estado deseado. */
  toggleWatchlist(mediaId: string, current: boolean): Observable<boolean> {
    return current ? this.removeFromWatchlist(mediaId) : this.addToWatchlist(mediaId);
  }

  // === Favoritos ===

  getFavorites(): Observable<MediaItem[]> {
    return this.http.get<MediaItem[]>(`${this.baseUrl}/favorites`).pipe(catchError(() => of<MediaItem[]>([])));
  }

  addToFavorites(mediaId: string): Observable<boolean> {
    return this.http.post<void>(`${this.baseUrl}/favorites/${encodeURIComponent(mediaId)}`, {}).pipe(
      map(() => true),
      catchError(() => of(false)),
    );
  }

  removeFromFavorites(mediaId: string): Observable<boolean> {
    return this.http.delete<void>(`${this.baseUrl}/favorites/${encodeURIComponent(mediaId)}`).pipe(
      map(() => false),
      catchError(() => of(true)),
    );
  }

  /** Alterna la pertenencia a favoritos. Devuelve el nuevo estado deseado. */
  toggleFavorite(mediaId: string, current: boolean): Observable<boolean> {
    return current ? this.removeFromFavorites(mediaId) : this.addToFavorites(mediaId);
  }
}
