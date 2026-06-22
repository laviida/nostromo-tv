export type PlayerStatus = "idle" | "loading" | "ready" | "playing" | "paused" | "seeking" | "ended" | "error";

export type PlayerErrorCode =
  | "STREAM_URL_FAILED"
  | "MEDIA_NOT_SUPPORTED"
  | "NETWORK"
  | "DECODE"
  | "BACKEND_UNAVAILABLE"
  | "UNKNOWN";

export interface PlayerError {
  code: PlayerErrorCode;
  message: string;
  cause?: unknown;
}

export interface PlayerSnapshot {
  status: PlayerStatus;
  currentTime: number;
  duration: number;
  bufferedPercent: number;
  volume: number;
  muted: boolean;
  error: PlayerError | null;
}

export interface AudioTrack {
  index: number;
  language: string | null;
  label: string;
  codec: string | null;
}

export interface SubtitleTrack {
  index: number;
  language: string | null;
  label: string;
  format: string | null;
  external: boolean;
}

export interface QualityProfile {
  profile: string;
  label: string;
  available: boolean;
}

export interface PlaybackInfo {
  duration: number;
  audioTracks: AudioTrack[];
  subtitles: SubtitleTrack[];
  qualities: QualityProfile[];
}

/** Selección activa de pistas. `subtitleIndex === null` = subtítulos desactivados. */
export interface TrackSelection {
  audioIndex: number | null;
  subtitleIndex: number | null;
  profile: string;
}
