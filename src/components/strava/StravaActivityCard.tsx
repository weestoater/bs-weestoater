import { memo, useMemo, useState } from 'react';
import { RouteMap } from './RouteMap';
import { decodePolyline } from '../../utils/polylineDecoder';
import { fetchStravaActivityDetail } from '../../utils/stravaApi';
import type { StravaActivity, StravaActivityDetail } from '../../interfaces/StravaActivity';
import type { ActivityHighlight } from '../../utils/stravaStats';
import { getActivityCategory } from '../../utils/stravaActivityType';
import {
  FEET_PER_METER,
  METERS_PER_MILE,
  MPH_PER_METER_PER_SECOND,
  formatActivityDateTime,
  formatDistance,
  formatDuration,
  formatSpeed,
} from '../../utils/stravaFormat';

interface StravaActivityCardProps {
  activity: StravaActivity;
  highlights?: ActivityHighlight[];
}

function decodeSafely(polyline: string | null) {
  if (!polyline) return [];
  try {
    return decodePolyline(polyline);
  } catch (error) {
    console.warn('Failed to decode Strava polyline:', error);
    return [];
  }
}

/**
 * StravaActivityCard Component
 * Displays a single live Strava activity. Details (route map, calories,
 * description) are fetched the first time the card is expanded.
 */
export const StravaActivityCard = memo(function StravaActivityCard({
  activity,
  highlights = [],
}: StravaActivityCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [detail, setDetail] = useState<StravaActivityDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const distanceMiles = activity.distanceM / METERS_PER_MILE;
  const durationMinutes = activity.movingTimeS / 60;
  const avgSpeedMph =
    activity.averageSpeedMs === null ? null : activity.averageSpeedMs * MPH_PER_METER_PER_SECOND;
  const elevationFt = activity.elevationGainM * FEET_PER_METER;
  const activityCategory = getActivityCategory(activity.sportType);
  const dateTime = formatActivityDateTime(activity.startDateLocal);
  const polyline = detail?.polyline ?? activity.polyline;
  const coordinates = useMemo(
    () => decodeSafely(polyline),
    [polyline],
  );

  const handleExpand = async (next: boolean) => {
    setExpanded(next);
    if (!next || detail || detailLoading) return;

    setDetailLoading(true);
    setDetailError(null);
    try {
      setDetail(await fetchStravaActivityDetail(activity.id));
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : 'Failed to load activity details');
    } finally {
      setDetailLoading(false);
    }
  };

  return (
  <div className="col-lg-4 col-sm-12 mb-1">
    <div className="accordion">
      <details
        className="accordion-item"
        onToggle={(event) => {
          setExpanded(event.currentTarget.open);
        }}
      >
        <summary
          className="accordion-header"
          role="button"
          aria-label={`${expanded ? 'Collapse' : 'Expand'} details ${dateTime}`}
          aria-expanded={expanded}
          onClick={() => {
            void handleExpand(!expanded);
          }}
        >
          <span className={`badge ${activityCategory.colorClass} me-2`}>
            <i className={`bi ${activityCategory.icon} me-1`} aria-hidden="true"></i>
          </span>
          <i className="bi bi-calendar3 me-1"></i>
            {dateTime}
        </summary>
        <p className="visually-hidden" role="status">
          {expanded && detailLoading ? 'Loading details' : expanded && detail ? 'Activity details loaded.' : ''}
        </p>
        <div className="accordion-body" aria-busy={detailLoading}>
          <h2>{activity.name}</h2>
          {detailError && <p role="alert">{detailError}</p>}
          <div className="row mb-2">
            <div className="col text-center">
              <small className="text-muted d-block"><i className="bi bi-signpost-2 text-primary me-1"></i>Distance</small>
              <strong>{formatDistance(distanceMiles, false)}</strong>
            </div>
            <div className="col text-center">
              <small className="text-muted d-block"><i className="bi bi-clock text-primary me-1"></i>Duration</small>
              <strong>{formatDuration(durationMinutes)}</strong>
            </div>
            <div className="col text-center">
              <small className="text-muted d-block"><i className="bi bi-speedometer2 text-primary me-1"></i>Avg Speed</small>
              <strong>{formatSpeed(avgSpeedMph, false)}</strong>
            </div>
            <div className="col text-center">
              <small className="text-muted d-block"><i className="bi bi-arrow-up text-primary me-1"></i>Elevation</small>
              <strong>{`${elevationFt.toFixed(0)} ft`}</strong>
            </div>
          </div>

          {/* Route Map */}
          {coordinates.length > 0 && (
          <div className="row mb-2">
            <h3>
            <i className="bi bi-geo-alt-fill me-2 text-info"></i>
            Route Map
            </h3>
            <RouteMap coordinates={coordinates} height="475px" title={activity.name} />
          </div>
          )}

          {detailLoading && (
            <div className="mb-3" aria-hidden="true">
              <div className="skeleton skeleton-text skeleton-text-short"></div>
              <div className="skeleton skeleton-detail"></div>
            </div>
          )}

          {/* Detailed Stats */}
          <div className="row mb-2">
            {activity.averageHeartrate !== null && (
              <div className="col">
                <small className="text-muted d-block"><i className="bi bi-heart-pulse-fill me-2"></i>Avg Heart Rate</small>
                <strong>{Math.round(activity.averageHeartrate)} bpm</strong>
              </div>
            )}
            {activity.maxHeartrate !== null && (
              <div className="col">
                <small className="text-muted d-block">
                  <i className="bi bi-heart-pulse text-danger me-1"></i>
                  Max Heart Rate</small>
                <strong>{Math.round(activity.maxHeartrate)} bpm</strong>
              </div>
            )}
            {detail?.calories != null && (
              <div className="col">
                <small className="text-muted d-block"><i className="bi bi-fire text-warning me-1"></i>Calories Burned</small>
                <strong>{Math.round(detail.calories)} kcal</strong>
              </div>
            )}
          </div>

          {detail?.description && (
            <div className="row mb-4">
              <p><strong>Comments</strong></p>
              <p>{detail.description}</p>
            </div>
          )}

          {(activity.kudosCount === null || activity.kudosCount > 0 || highlights.length > 0) && (
            <p className="mb-0 d-flex flex-wrap gap-2">
              {activity.kudosCount === null ? (
                <span className="text-muted">Kudos unavailable</span>
              ) : activity.kudosCount > 0 ? (
                <span className="badge strava-kudos">
                  <i className="bi bi-hand-thumbs-up me-1" aria-hidden="true"></i>
                  {activity.kudosCount} kudos
                </span>
              ) : null}
              {highlights.map((highlight) => (
                <span key={highlight.key} className="badge bg-success">
                  <i className="bi bi-award me-1" aria-hidden="true"></i>
                  {highlight.label}
                </span>
              ))}
            </p>
          )}

          </div>

      </details>
    </div>
  </div>  
  );
});
