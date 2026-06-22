import { Injectable, inject } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { Observable } from "rxjs";
import { environment } from "../../../environments/environment";
import { AuthService } from "./auth.service";
import { PlaybackInfo } from "../../features/player/player.types";

export type TranscodeProfile = "original" | "720p" | "1080p" | "4k";

export interface StreamUrlOptions {
  profile?: TranscodeProfile | string;
  /** Índice de pista de audio a remuxar/transcodificar. */
  audio?: number | null;
  /** Índice de pista de subtítulo a incrustar (hardsub/transcode). */
  subtitle?: number | null;
  /** Posición de búsqueda en segundos. Solo se aplica a URLs de transcodificación. */
  seek?: number;
}

@Injectable({ providedIn: "root" })
export class StreamingService {
  private readonly auth = inject(AuthService);
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  /**
   * Construye la URL absoluta del endpoint de streaming incluyendo el JWT en
   * la query string (`?token=…`). Los elementos `<video>` y AVPlay no envían
   * el header `Authorization`, por lo que el backend acepta el token vía query.
   */
  getStreamUrl(mediaId: string, opts: StreamUrlOptions = {}): string {
    const profile = opts.profile ?? "original";
    const id = encodeURIComponent(mediaId);
    const base =
      profile === "original"
        ? `${this.apiUrl}/stream/${id}`
        : `${this.apiUrl}/stream/${id}/transcode/${encodeURIComponent(profile)}`;

    const params = new URLSearchParams();
    if (opts.audio != null) params.set("audio", String(opts.audio));
    if (opts.subtitle != null) params.set("subtitle", String(opts.subtitle));
    if (opts.seek != null && base.includes("/transcode/")) params.set("seek", String(opts.seek));
    const token = this.auth.getToken();
    if (token) params.set("token", token);

    const query = params.toString();
    return query ? `${base}?${query}` : base;
  }

  getTranscodeUrl(mediaId: string, profile: Exclude<TranscodeProfile, "original">): string {
    return this.getStreamUrl(mediaId, { profile });
  }

  /** Metadatos de pistas disponibles (audio, subtítulos, calidades). */
  getPlaybackInfo(mediaId: string): Observable<PlaybackInfo> {
    return this.http.get<PlaybackInfo>(`${this.apiUrl}/stream/${encodeURIComponent(mediaId)}/playback-info`);
  }

  /** URL WebVTT de una pista de subtítulo externa, con token en query. */
  getSubtitleUrl(mediaId: string, streamIndex: number): string {
    const base = `${this.apiUrl}/stream/${encodeURIComponent(mediaId)}/subtitles/${streamIndex}`;
    const token = this.auth.getToken();
    return token ? `${base}?token=${encodeURIComponent(token)}` : base;
  }
}
