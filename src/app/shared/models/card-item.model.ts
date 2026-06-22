import { MediaItem } from "../../core/services/media.service";
import { Series, Episode } from "./series.model";

export type CardKind = "movie" | "series" | "episode";

/** Modelo unificado para tarjetas de catálogo (PosterCard / MediaRow). */
export interface CardItem {
  id: string;
  title: string;
  posterUrl: string | null;
  year: number | null;
  rating: number | null;
  /** Progreso de visionado 0-100 (para la barra inferior). */
  progress?: number;
  badge?: "4K" | "HD";
  kind: CardKind;
  /** Comandos de router para navegar al activar la tarjeta. */
  routerLink: unknown[];
}

function qualityBadge(resolution: string | null | undefined): "4K" | "HD" | undefined {
  if (!resolution) return undefined;
  const r = resolution.toLowerCase();
  if (r.includes("2160") || r.includes("4k") || r.includes("uhd")) return "4K";
  if (r.includes("1080") || r.includes("720") || r.includes("hd")) return "HD";
  return undefined;
}

/**
 * Convierte un `MediaItem` (película o episodio) en `CardItem`.
 * Las series se enrutan a `/series/:id`; el resto a `/detail/:id`.
 */
export function mediaToCard(item: MediaItem, progress?: number): CardItem {
  const isSeries = item.type === "series" || (!!item.seriesId && item.episodeNumber == null);
  return {
    id: item.id,
    title: item.title,
    posterUrl: item.posterUrl,
    year: item.year,
    rating: item.rating,
    progress: progress ?? clampProgress(item),
    badge: qualityBadge(item.resolution),
    kind: isSeries ? "series" : item.episodeNumber != null ? "episode" : "movie",
    routerLink: isSeries && item.seriesId ? ["/series", item.seriesId] : ["/detail", item.id],
  };
}

/** Convierte una `Series` en `CardItem` (enruta a `/series/:id`). */
export function seriesToCard(series: Series): CardItem {
  return {
    id: series.id,
    title: series.title,
    posterUrl: series.posterUrl,
    year: series.firstAirYear,
    rating: series.rating,
    badge: undefined,
    kind: "series",
    routerLink: ["/series", series.id],
  };
}

/** Convierte un `Episode` en `CardItem` (enruta a `/player/:id`). */
export function episodeToCard(episode: Episode): CardItem {
  const dur = episode.durationSeconds ?? 0;
  const prog = episode.progressSeconds ?? 0;
  return {
    id: episode.id,
    title: episode.episodeTitle || episode.title,
    posterUrl: episode.posterUrl ?? episode.backdropUrl,
    year: null,
    rating: null,
    progress: dur > 0 ? Math.min(100, Math.round((prog / dur) * 100)) : 0,
    kind: "episode",
    routerLink: ["/player", episode.id],
  };
}

function clampProgress(item: MediaItem): number | undefined {
  const maybe = item as MediaItem & { progress?: number };
  if (typeof maybe.progress === "number") return Math.max(0, Math.min(100, maybe.progress));
  return undefined;
}
