import { DestroyRef, Injectable, Signal, computed, inject, signal } from "@angular/core";
import { firstValueFrom } from "rxjs";
import { MediaItem, MediaService } from "../../../core/services/media.service";
import { PlaybackService } from "../../../core/services/playback.service";
import { StreamingService } from "../../../core/services/streaming.service";
import { VideoBackend, VideoBackendEvents } from "../backends/video-backend";
import { createVideoBackend } from "../backends/video-backend.factory";
import { PlaybackInfo, PlayerError, PlayerStatus, TrackSelection } from "../player.types";

const PROGRESS_REPORT_INTERVAL_MS = 10_000;

@Injectable()
export class PlayerService {
  private readonly mediaService = inject(MediaService);
  private readonly streamingService = inject(StreamingService);
  private readonly playbackService = inject(PlaybackService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly _status = signal<PlayerStatus>("idle");
  private readonly _currentTime = signal(0);
  private readonly _duration = signal(0);
  private readonly _bufferedPercent = signal(0);
  private readonly _volume = signal(1);
  private readonly _muted = signal(false);
  private readonly _error = signal<PlayerError | null>(null);
  private readonly _mediaItem = signal<MediaItem | null>(null);
  private readonly _playbackInfo = signal<PlaybackInfo | null>(null);
  private readonly _selection = signal<TrackSelection>({ audioIndex: null, subtitleIndex: null, profile: "original" });
  /** Última posición de seek en modo transcode. Se usa para reconstruir la URL del stream. */
  private _lastTranscodeSeek = -1;

  readonly status: Signal<PlayerStatus> = this._status.asReadonly();
  readonly currentTime: Signal<number> = this._currentTime.asReadonly();
  readonly duration: Signal<number> = this._duration.asReadonly();
  readonly bufferedPercent: Signal<number> = this._bufferedPercent.asReadonly();
  readonly volume: Signal<number> = this._volume.asReadonly();
  readonly muted: Signal<boolean> = this._muted.asReadonly();
  readonly error: Signal<PlayerError | null> = this._error.asReadonly();
  readonly mediaItem: Signal<MediaItem | null> = this._mediaItem.asReadonly();
  readonly playbackInfo: Signal<PlaybackInfo | null> = this._playbackInfo.asReadonly();
  readonly selection: Signal<TrackSelection> = this._selection.asReadonly();
  readonly paused = computed(() => {
    const s = this._status();
    return s === "paused" || s === "ended" || s === "idle" || s === "ready";
  });

  private backend: VideoBackend | null = null;
  private host: HTMLElement | null = null;
  private progressTimer: ReturnType<typeof setInterval> | null = null;
  private disposed = false;
  private currentMediaId: string | null = null;
  /** Evita doble procesamiento de errores del backend. */
  private errorHandled = false;

  constructor() {
    this.destroyRef.onDestroy(() => this.dispose());
  }

  attach(host: HTMLElement): void {
    if (this.backend && this.host === host) return;
    if (this.backend) {
      this.backend.destroy();
      this.backend = null;
    }
    this.host = host;
    this.backend = createVideoBackend();
    this.backend.attach(host, this.buildEvents());
  }

  async loadMedia(mediaId: string, opts: { restart?: boolean } = {}): Promise<void> {
    if (!this.backend) {
      this.setError({
        code: "BACKEND_UNAVAILABLE",
        message: "El reproductor no está inicializado",
      });
      return;
    }

    this.reset();
    this.errorHandled = false;
    this.currentMediaId = mediaId;
    this._status.set("loading");

    let item: MediaItem;
    try {
      item = await firstValueFrom(this.mediaService.getById(mediaId));
      this._mediaItem.set(item);
    } catch (cause) {
      this.setError({
        code: "STREAM_URL_FAILED",
        message: "No se pudo cargar la información del medio",
        cause,
      });
      return;
    }

    let startAt = 0;
    if (!opts.restart) {
      try {
        const progress = await firstValueFrom(this.playbackService.getProgress(mediaId));
        if (progress?.currentTime && progress.currentTime > 5) {
          startAt = progress.currentTime;
        }
      } catch {
        /* sin progreso previo */
      }
    }

    void this.loadPlaybackInfo(mediaId);

    const url = this.streamingService.getStreamUrl(mediaId, this.urlOptions());
    await this.backend.load(url, startAt);

    if (this._status() === "error") return;

    await this.play();
    this.startProgressTimer();
  }

  private async loadPlaybackInfo(mediaId: string): Promise<void> {
    try {
      const info = await firstValueFrom(this.streamingService.getPlaybackInfo(mediaId));
      this._playbackInfo.set(info);
      const defaultAudio = info.audioTracks[0]?.index ?? null;
      this._selection.update((sel) => ({ ...sel, audioIndex: sel.audioIndex ?? defaultAudio }));
    } catch {
      this._playbackInfo.set(null);
    }
  }

  /** Cambia la pista de audio y recarga el stream conservando la posición. */
  setAudioTrack(index: number | null): void {
    if (this._selection().audioIndex === index) return;
    this._lastTranscodeSeek = -1;
    this._selection.update((sel) => ({ ...sel, audioIndex: index }));
    void this.reloadWithSelection();
  }

  /** Activa/desactiva subtítulos (`null` = ninguno) y recarga el stream. */
  setSubtitleTrack(index: number | null): void {
    if (this._selection().subtitleIndex === index) return;
    this._lastTranscodeSeek = -1;
    this._selection.update((sel) => ({ ...sel, subtitleIndex: index }));
    void this.reloadWithSelection();
  }

  /** Cambia el perfil de calidad y recarga el stream. */
  setQuality(profile: string): void {
    if (this._selection().profile === profile) return;
    this._lastTranscodeSeek = -1;
    this._selection.update((sel) => ({ ...sel, profile }));
    void this.reloadWithSelection();
  }

  private async reloadWithSelection(): Promise<void> {
    if (!this.backend || !this.currentMediaId) return;
    const resumeAt = this._currentTime();
    const url = this.streamingService.getStreamUrl(this.currentMediaId, this.urlOptions());
    this._status.set("loading");
    await this.backend.load(url, resumeAt);
    if (this._status() === "error") return;
    await this.play();
  }

  private urlOptions() {
    const sel = this._selection();
    return {
      profile: sel.profile,
      audio: sel.audioIndex,
      subtitle: sel.subtitleIndex,
      seek: this._lastTranscodeSeek > 0 ? this._lastTranscodeSeek : undefined,
    };
  }

  async play(): Promise<void> {
    await this.backend?.play();
  }

  pause(): void {
    this.backend?.pause();
  }

  togglePlayPause(): void {
    if (this.paused()) {
      void this.play();
    } else {
      this.pause();
    }
  }

  seekTo(seconds: number): void {
    // For transcode mode, store the seek position so the URL gets rebuilt with the seek param.
    // Direct play uses video.currentTime natively, so no URL rebuild needed.
    const isTranscode = this._selection().profile !== "original";
    if (isTranscode) {
      this._lastTranscodeSeek = seconds;
      void this.reloadWithSelection();
    } else {
      this.backend?.seekTo(seconds);
    }
  }

  seekRelative(delta: number): void {
    const current = this._currentTime();
    this.seekTo(current + delta);
  }

  setVolume(v: number): void {
    const clamped = Math.max(0, Math.min(1, v));
    this._volume.set(clamped);
    this.backend?.setVolume(clamped);
    if (clamped > 0 && this._muted()) {
      this._muted.set(false);
      this.backend?.setMuted(false);
    }
  }

  toggleMute(): void {
    const next = !this._muted();
    this._muted.set(next);
    this.backend?.setMuted(next);
  }

  reportProgressNow(): void {
    const item = this._mediaItem();
    const time = this._currentTime();
    const duration = this._duration();
    if (!item || time <= 0 || duration <= 0) return;
    this.playbackService.reportProgress(item.id, time, duration).subscribe({
      error: (err) => console.error("[Player] reportProgress failed", err),
    });
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.reportProgressNow();
    this.stopProgressTimer();
    if (this.backend) {
      this.backend.destroy();
      this.backend = null;
    }
    this.host = null;
  }

  private reset(): void {
    this._currentTime.set(0);
    this._duration.set(0);
    this._bufferedPercent.set(0);
    this._error.set(null);
    this._mediaItem.set(null);
    this._playbackInfo.set(null);
    this._selection.set({ audioIndex: null, subtitleIndex: null, profile: "original" });
    this._status.set("idle");
    this.errorHandled = false;
  }

  private setError(err: PlayerError): void {
    // Evitar doble procesamiento: si ya estamos en error, no sobrescribir
    if (this._status() === "error") return;
    console.error("[Player]", err);
    this._error.set(err);
    this._status.set("error");
  }

  private buildEvents(): VideoBackendEvents {
    return {
      onTimeUpdate: (t) => {
        this._currentTime.set(t);
        // Reset the last transcode seek once we have a valid timeupdate flowing.
        if (this._lastTranscodeSeek > 0) {
          this._lastTranscodeSeek = -1;
        }
      },
      onDurationChange: (d) => this._duration.set(d),
      onBuffered: (p) => this._bufferedPercent.set(p),
      onStatus: (s) => {
        if (s === "error" && this.errorHandled) return;
        this._status.set(s);
      },
      onError: (e) => {
        if (this.errorHandled) return;
        this.errorHandled = true;
        this.setError(e);
      },
      onEnded: () => this.reportProgressNow(),
    };
  }

  private startProgressTimer(): void {
    this.stopProgressTimer();
    this.progressTimer = setInterval(() => this.reportProgressNow(), PROGRESS_REPORT_INTERVAL_MS);
  }

  private stopProgressTimer(): void {
    if (this.progressTimer) {
      clearInterval(this.progressTimer);
      this.progressTimer = null;
    }
  }
}
