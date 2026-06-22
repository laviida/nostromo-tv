import { PlayerError } from "../player.types";
import { VideoBackend, VideoBackendEvents, isValidStreamUrl } from "./video-backend";

interface AvPlayListener {
  onbufferingstart?: () => void;
  onbufferingprogress?: (percent: number) => void;
  onbufferingcomplete?: () => void;
  oncurrentplaytime?: (currentTime: number) => void;
  onstreamcompleted?: () => void;
  onerror?: (errorType: string) => void;
  onevent?: (eventType: string, eventData: string) => void;
}

interface AvPlay {
  open(url: string): void;
  close(): void;
  prepare(): void;
  prepareAsync(success: () => void, error: (e: unknown) => void): void;
  play(): void;
  pause(): void;
  stop(): void;
  seekTo(ms: number, success?: () => void, error?: (e: unknown) => void): void;
  jumpForward(ms: number, success?: () => void, error?: (e: unknown) => void): void;
  jumpBackward(ms: number, success?: () => void, error?: (e: unknown) => void): void;
  getDuration(): number;
  getCurrentTime(): number;
  getState(): string;
  setDisplayRect(x: number, y: number, w: number, h: number): void;
  setListener(listener: AvPlayListener): void;
}

interface TizenGlobal {
  webapis?: { avplay?: AvPlay };
  tizen?: unknown;
}

export class TizenAvPlayBackend implements VideoBackend {
  readonly name = "tizen-avplay" as const;

  private host: HTMLElement | null = null;
  private events: VideoBackendEvents | null = null;
  private avPlayer: AvPlay | null = null;
  private displayObject: HTMLElement | null = null;
  private durationMs = 0;
  private volume = 1;
  private muted = false;
  /** Evita emitir error múltiples veces. */
  private errorEmitted = false;

  attach(host: HTMLElement, events: VideoBackendEvents): void {
    this.host = host;
    this.events = events;

    const obj = host.ownerDocument.createElement("object");
    obj.setAttribute("type", "application/avplayer");
    obj.style.width = "100%";
    obj.style.height = "100%";
    obj.style.position = "absolute";
    obj.style.inset = "0";
    host.appendChild(obj);
    this.displayObject = obj;
  }

  async load(url: string, startAt = 0): Promise<void> {
    this.errorEmitted = false;

    if (!isValidStreamUrl(url)) {
      this.emitError({
        code: "STREAM_URL_FAILED",
        message: `URL de streaming inválida: ${String(url)}`,
      });
      return;
    }

    const avPlay = this.resolveAvPlay();
    if (!avPlay) {
      this.emitError({
        code: "BACKEND_UNAVAILABLE",
        message: "Reproductor AVPlay no disponible en este dispositivo",
      });
      return;
    }

    this.avPlayer = avPlay;
    this.events?.onStatus("loading");

    try {
      avPlay.open(url);
      avPlay.setDisplayRect(0, 0, 1920, 1080);
      avPlay.setListener(this.buildListener());
    } catch (cause) {
      this.emitError({ code: "UNKNOWN", message: "Error inicializando AVPlay", cause });
      return;
    }

    return new Promise<void>((resolve) => {
      try {
        avPlay.prepareAsync(
          () => {
            try {
              this.durationMs = avPlay.getDuration();
              this.events?.onDurationChange(this.durationMs / 1000);
              if (startAt > 0) {
                avPlay.seekTo(Math.floor(startAt * 1000));
              }
              this.events?.onStatus("ready");
            } finally {
              resolve();
            }
          },
          (cause) => {
            this.emitError({ code: "MEDIA_NOT_SUPPORTED", message: "AVPlay no pudo preparar el medio", cause });
            resolve();
          },
        );
      } catch (cause) {
        this.emitError({ code: "UNKNOWN", message: "Excepción en prepareAsync", cause });
        resolve();
      }
    });
  }

  async play(): Promise<void> {
    if (!this.avPlayer) return;
    try {
      this.avPlayer.play();
      this.events?.onStatus("playing");
    } catch (cause) {
      this.emitError({ code: "UNKNOWN", message: "Error al reproducir", cause });
    }
  }

  pause(): void {
    if (!this.avPlayer) return;
    try {
      this.avPlayer.pause();
      this.events?.onStatus("paused");
    } catch (cause) {
      this.emitError({ code: "UNKNOWN", message: "Error al pausar", cause });
    }
  }

  seekTo(seconds: number): void {
    if (!this.avPlayer) return;
    try {
      this.avPlayer.seekTo(Math.max(0, Math.floor(seconds * 1000)));
    } catch {
      /* ignore */
    }
  }

  seekRelative(deltaSeconds: number): void {
    if (!this.avPlayer) return;
    try {
      const ms = Math.abs(Math.floor(deltaSeconds * 1000));
      if (deltaSeconds >= 0) this.avPlayer.jumpForward(ms);
      else this.avPlayer.jumpBackward(ms);
    } catch {
      /* ignore */
    }
  }

  setVolume(volume: number): void {
    // AVPlay no expone setVolume estándar en todas las versiones; almacenar.
    this.volume = Math.max(0, Math.min(1, volume));
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  destroy(): void {
    // 1. Detener y cerrar el player AVPlay
    if (this.avPlayer) {
      try {
        this.avPlayer.stop();
      } catch {
        /* ignore */
      }
      try {
        this.avPlayer.close();
      } catch {
        /* ignore */
      }
      // Limpiar el listener para evitar callbacks post-destroy
      try {
        this.avPlayer.setListener({});
      } catch {
        /* ignore */
      }
    }

    // 2. Limpiar referencias en orden inverso
    this.events = null;
    this.avPlayer = null;
    if (this.displayObject) {
      this.displayObject.remove();
      this.displayObject = null;
    }
    this.host = null;
    this.errorEmitted = false;
  }

  private resolveAvPlay(): AvPlay | null {
    if (typeof window === "undefined") return null;
    const w = window as unknown as TizenGlobal;
    if (!w.tizen || !w.webapis?.avplay) return null;
    return w.webapis.avplay;
  }

  private buildListener(): AvPlayListener {
    return {
      onbufferingstart: () => this.events?.onStatus("loading"),
      onbufferingprogress: (p) => this.events?.onBuffered(p),
      onbufferingcomplete: () => this.events?.onStatus("playing"),
      oncurrentplaytime: (ms) => this.events?.onTimeUpdate(ms / 1000),
      onstreamcompleted: () => {
        this.events?.onStatus("ended");
        this.events?.onEnded();
      },
      onerror: (errorType) => {
        if (this.errorEmitted) return;
        this.errorEmitted = true;
        this.emitError({
          code: "UNKNOWN",
          message: `AVPlay error: ${errorType}`,
        });
      },
    };
  }

  private emitError(error: PlayerError): void {
    console.error("[Player][AVPlay]", error);
    this.events?.onStatus("error");
    this.events?.onError(error);
  }

  // Mantiene el campo `volume`/`muted` por compatibilidad futura cuando se enlace
  // con `webapis.audiocontrol`. Sin uso ahora — silenciado.
  /* istanbul ignore next */
  private __keepUnused(): [number, boolean, HTMLElement | null] {
    return [this.volume, this.muted, this.host];
  }
}
