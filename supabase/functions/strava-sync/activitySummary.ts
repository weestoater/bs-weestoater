export interface StravaApiActivity {
  id: number;
  name: string;
  type?: string;
  sport_type?: string;
  start_date_local: string;
  distance?: number;
  moving_time?: number;
  total_elevation_gain?: number;
  average_speed?: number;
  average_heartrate?: number;
  max_heartrate?: number;
  kudos_count?: number | null;
  calories?: number;
  description?: string | null;
  map?: { polyline?: string | null; summary_polyline?: string | null };
}

export function toActivitySummary(a: StravaApiActivity) {
  return {
    id: a.id,
    name: a.name,
    sport_type: a.sport_type || a.type,
    start_date_local: a.start_date_local,
    distance_m: a.distance ?? 0,
    moving_time_s: a.moving_time ?? 0,
    elevation_gain_m: a.total_elevation_gain ?? 0,
    average_speed_ms: a.average_speed ?? null,
    average_heartrate: a.average_heartrate ?? null,
    max_heartrate: a.max_heartrate ?? null,
    kudos_count: a.kudos_count ?? null,
    summary_polyline: a.map?.summary_polyline || null,
    synced_at: new Date().toISOString(),
  };
}
