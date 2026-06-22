import { PlayerError, PlayerStatus } from "../player.types";

export interface VideoBackendEvents {
  onTimeUpdate(currentTime: number): void;
  onDurationChange(duration: number): void;
  onBuffered(percent: number): void;
  onStatus(status: PlayerStatus): void;
  onError(error: PlayerError): void;
  onEnded(): void;
}

export interface VideoBackend {
  readonly name: "html" | "tizen-avplay";
  attach(host: HTMLElement, events: VideoBackendEvents): void;
  load(url: string, startAt?: number): Promise<void>;
  play(): Promise<void>;
  pause(): void;
  seekTo(seconds: number): void;
  seekRelative(deltaSeconds: number): void;
  setVolume(volume: number): void;
  setMuted(muted: boolean): void;
  destroy(): void;
}

const ABSOLUTE_HTTP_URL = /^https?:\/\/[^\s]+$/i;

export function isValidStreamUrl(url: string | null | undefined): url is string {
  return typeof url === "string" && ABSOLUTE_HTTP_URL.test(url);
}
