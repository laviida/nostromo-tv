export interface Media {
  id: string;
  title: string;
  overview: string;
  year: number;
  rating: number;
  duration: number; // minutes
  posterUrl: string | null;
  backdropUrl: string | null;
  type: MediaType;
  genres: string[];
  addedAt: string;
}

export enum MediaType {
  MOVIE = "movie",
  SERIES = "series",
  EPISODE = "episode",
}

export interface PaginatedResponse<T> {
  data: T[];
  nextCursor: string | null;
  hasMore: boolean;
  total: number;
}

export interface MediaRow {
  id: string;
  title: string;
  items: Media[];
}
