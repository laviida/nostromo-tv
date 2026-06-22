export type MetadataStatus = "pending" | "in_progress" | "done" | "failed" | "not_found";

export interface Series {
  id: string;
  libraryId: string;
  title: string;
  originalTitle?: string | null;
  overview: string | null;
  firstAirYear: number | null;
  posterUrl: string | null;
  backdropUrl: string | null;
  logoUrl: string | null;
  genres: string[] | null;
  cast?: string[] | null;
  rating: number | null;
  seasonCount: number;
  episodeCount: number;
  metadataStatus?: MetadataStatus;
  tmdbId?: number | null;
  seasons?: Season[];
}

export interface Season {
  id: string;
  seriesId: string;
  seasonNumber: number;
  title: string | null;
  overview: string | null;
  posterUrl: string | null;
  episodeCount: number;
  year: number | null;
}

export interface Episode {
  id: string;
  seriesId: string;
  seasonId: string;
  seasonNumber: number;
  episodeNumber: number;
  episodeTitle: string | null;
  title: string;
  overview: string | null;
  posterUrl: string | null;
  backdropUrl: string | null;
  durationSeconds: number | null;
  progressSeconds: number | null;
  addedAt: string;
}
