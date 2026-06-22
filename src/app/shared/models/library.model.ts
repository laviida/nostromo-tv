export interface Library {
  id: string;
  name: string;
  path: string;
  itemCount?: number | null;
  seriesCount?: number | null;
  lastScanAt?: string | null;
}
