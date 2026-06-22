import { HtmlVideoBackend } from "./html-video.backend";
import { TizenAvPlayBackend } from "./tizen-avplay.backend";
import { VideoBackend } from "./video-backend";

interface MaybeTizenWindow {
  tizen?: { tvinputdevice?: unknown };
  webapis?: { avplay?: unknown };
}

export function isTizenEnvironment(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as MaybeTizenWindow;
  return !!w.tizen && !!w.tizen.tvinputdevice && !!w.webapis?.avplay;
}

export function createVideoBackend(): VideoBackend {
  return isTizenEnvironment() ? new TizenAvPlayBackend() : new HtmlVideoBackend();
}
