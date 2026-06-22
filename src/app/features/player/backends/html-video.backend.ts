import { PlayerError } from "../player.types";
import { VideoBackend, VideoBackendEvents, isValidStreamUrl } from "./video-backend";

export class HtmlVideoBackend implements VideoBackend {
  readonly name = "html" as const;

  private video: HTMLVideoElement | null = null;
  private host: HTMLElement | null = null;
  private events: VideoBackendEvents | null = null;
  private wasPlayingBeforeSeek = false;
  /** Evita emitir error múltiples veces por el mismo fallo de stream. */
  private errorEmitted = false;
  /** Map de event → callback para poder removerlos en destroy. */
  private boundListeners: Map<string, WeakMap<HTMLVideoElement, () => void>> | null = null;

  attach(host: HTMLElement, events: VideoBackendEvents): void {
    this.host = host;
    this.events = events;
    this.boundListeners = new Map();

    const video = host.ownerDocument.createElement("video");
    video.className = "w-full h-full object-contain bg-black";
    video.setAttribute("playsinline", "");
    video.preload = "auto";
    video.autoplay = false;
    video.controls = false;

    this.bindListeners(video);

    host.appendChild(video);
    this.video = video;
  }

  async load(url: string, startAt = 0): Promise<void> {
    const video = this.assertVideo();
    if (!isValidStreamUrl(url)) {
      this.emitError({
        code: "STREAM_URL_FAILED",
        message: `URL de streaming inválida: ${String(url)}`,
      });
      return;
    }

    this.events?.onStatus("loading");

    return new Promise<void>((resolve) => {
      const onLoaded = (): void => {
        video.removeEventListener("loadedmetadata", onLoaded);
        video.removeEventListener("error", onErrorOnce);
        if (startAt > 0 && Number.isFinite(video.duration) && video.duration > 0) {
          try {
            video.currentTime = Math.min(startAt, video.duration - 1);
          } catch {
            /* ignore seek-on-load failures */
          }
        }
        this.events?.onStatus("ready");
        resolve();
      };
      const onErrorOnce = (): void => {
        video.removeEventListener("loadedmetadata", onLoaded);
        video.removeEventListener("error", onErrorOnce);
        // El error real ya se notifica vía el listener permanente.
        resolve();
      };
      video.addEventListener("loadedmetadata", onLoaded, { once: true });
      video.addEventListener("error", onErrorOnce, { once: true });

      video.src = url;
      video.load();
    });
  }

  async play(): Promise<void> {
    const video = this.assertVideo();
    try {
      await video.play();
    } catch (cause) {
      this.emitError({
        code: "UNKNOWN",
        message: "No se pudo iniciar la reproducción",
        cause,
      });
    }
  }

  pause(): void {
    this.video?.pause();
  }

  seekTo(seconds: number): void {
    const video = this.video;
    if (!video) return;
    const target = Math.max(0, Math.min(Number.isFinite(video.duration) ? video.duration : seconds, seconds));
    try {
      video.currentTime = target;
    } catch {
      /* ignore */
    }
  }

  seekRelative(deltaSeconds: number): void {
    const video = this.video;
    if (!video) return;
    this.seekTo(video.currentTime + deltaSeconds);
  }

  setVolume(volume: number): void {
    const video = this.video;
    if (!video) return;
    video.volume = Math.max(0, Math.min(1, volume));
  }

  setMuted(muted: boolean): void {
    if (!this.video) return;
    this.video.muted = muted;
  }

  destroy(): void {
    const video = this.video;
    if (video) {
      this.unbindListeners(video);
      try {
        video.pause();
        video.removeAttribute("src");
        video.load();
      } catch {
        /* ignore */
      }
      video.remove();
    }
    this.boundListeners = null;
    this.events = null;
    this.host = null;
    this.video = null;
    this.wasPlayingBeforeSeek = false;
    this.errorEmitted = false;
  }

  private bindListener(video: HTMLVideoElement, event: string, callback: () => void): void {
    video.addEventListener(event, callback);
    let map = this.boundListeners?.get(event);
    if (!map) {
      map = new WeakMap();
      this.boundListeners!.set(event, map);
    }
    map.set(video, callback);
  }

  private unbindListeners(video: HTMLVideoElement): void {
    if (!this.boundListeners) return;
    for (const [event, map] of this.boundListeners) {
      const cb = map.get(video);
      if (cb) {
        video.removeEventListener(event, cb);
      }
    }
  }

  private bindListeners(video: HTMLVideoElement): void {
    this.bindListener(video, "loadedmetadata", () => {
      this.events?.onDurationChange(Number.isFinite(video.duration) ? video.duration : 0);
    });
    this.bindListener(video, "durationchange", () => {
      this.events?.onDurationChange(Number.isFinite(video.duration) ? video.duration : 0);
    });
    this.bindListener(video, "timeupdate", () => {
      this.events?.onTimeUpdate(video.currentTime);
    });
    this.bindListener(video, "progress", () => {
      if (video.buffered.length === 0 || !video.duration || !Number.isFinite(video.duration)) return;
      const end = video.buffered.end(video.buffered.length - 1);
      this.events?.onBuffered((end / video.duration) * 100);
    });
    this.bindListener(video, "waiting", () => this.events?.onStatus("loading"));
    this.bindListener(video, "playing", () => this.events?.onStatus("playing"));
    this.bindListener(video, "pause", () => {
      if (!video.ended) this.events?.onStatus("paused");
    });
    this.bindListener(video, "seeking", () => {
      this.wasPlayingBeforeSeek = !video.paused;
      this.events?.onStatus("seeking");
    });
    this.bindListener(video, "seeked", () => {
      this.events?.onStatus(this.wasPlayingBeforeSeek ? "playing" : "paused");
    });
    this.bindListener(video, "ended", () => {
      this.events?.onStatus("ended");
      this.events?.onEnded();
    });
    this.bindListener(video, "error", () => {
      if (this.errorEmitted) return;
      this.errorEmitted = true;
      this.emitError(this.mapVideoError(video));
    });
  }

  private mapVideoError(video: HTMLVideoElement): PlayerError {
    const err = video.error;
    if (!err) {
      return { code: "UNKNOWN", message: "Error desconocido del reproductor" };
    }
    switch (err.code) {
      case MediaError.MEDIA_ERR_ABORTED:
        return { code: "UNKNOWN", message: "Reproducción abortada", cause: err };
      case MediaError.MEDIA_ERR_NETWORK:
        return { code: "NETWORK", message: "Error de red al cargar el medio", cause: err };
      case MediaError.MEDIA_ERR_DECODE:
        return { code: "DECODE", message: "Error al decodificar el medio", cause: err };
      case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED:
        return {
          code: "MEDIA_NOT_SUPPORTED",
          message: "Formato no soportado en este reproductor",
          cause: err,
        };
      default:
        return { code: "UNKNOWN", message: err.message || "Error desconocido", cause: err };
    }
  }

  private emitError(error: PlayerError): void {
    console.error("[Player]", error);
    this.events?.onStatus("error");
    this.events?.onError(error);
  }

  private assertVideo(): HTMLVideoElement {
    if (!this.video) {
      throw new Error("HtmlVideoBackend no está conectado a un host");
    }
    return this.video;
  }
}
