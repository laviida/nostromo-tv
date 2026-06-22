import { Injectable, inject, signal, computed } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { Observable, tap, of } from "rxjs";
import { environment } from "../../../environments/environment";
import { Library } from "../../shared/models/library.model";

@Injectable({ providedIn: "root" })
export class LibrariesService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/libraries`;

  private readonly _cache = signal<Library[] | null>(null);
  readonly libraries = computed(() => this._cache() ?? []);

  list(forceRefresh = false): Observable<Library[]> {
    const cached = this._cache();
    if (cached && !forceRefresh) {
      return of(cached);
    }
    return this.http.get<Library[]>(this.baseUrl).pipe(tap((libs) => this._cache.set(libs ?? [])));
  }

  invalidate(): void {
    this._cache.set(null);
  }
}
