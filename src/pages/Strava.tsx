import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { PageTitleH1 } from "../components/global/pageTitleHeading";
import { BackToTop } from "../components/global/BackToTop";
import { ErrorAlert } from "../components/global/ErrorAlert";
import { LoadingSpinner } from "../components/global/LoadingSpinner";

import { StravaActivityCard } from "../components/strava/StravaActivityCard";
import { MonthlyActivityTrends } from "../components/strava/MonthlyActivityTrends";
import { fetchStravaActivities } from "../utils/stravaApi";

import type { StravaActivity } from "../interfaces/StravaActivity";
import {
  countActivityTypes,
  filterActivitiesByType,
} from "../utils/stravaActivityType";
import {
  DATE_RANGE_OPTIONS,
  filterActivitiesByCalendarDate,
  filterActivitiesByDateRange,
  type DateRangeValue,
} from "../utils/stravaDateRange";
import { formatDistance, formatDuration } from "../utils/stravaFormat";
import {
  getActivityHighlights,
  getMonthlyActivityTrends,
  summarizeActivities,
} from "../utils/stravaStats";

const ACTIVITY_BATCH_SIZE = 20;
type StravaTab = "activities" | "trends";

export const StravaPage = () => {
  const [activities, setActivities] = useState<StravaActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedActivityTypes, setSelectedActivityTypes] = useState<string[]>([]);
  const [dateRange, setDateRange] = useState<DateRangeValue>("all");
  const [search, setSearch] = useState("");
  const [year, setYear] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [visibleCount, setVisibleCount] = useState(ACTIVITY_BATCH_SIZE);
  const [activeTab, setActiveTab] = useState<StravaTab>("activities");
  const activitiesTabRef = useRef<HTMLButtonElement>(null);
  const trendsTabRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let cancelled = false;
    fetchStravaActivities()
      .then((data) => {
        if (!cancelled) setActivities(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load Strava activities");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const activityTypes = useMemo(() => countActivityTypes(activities), [activities]);
  const activityHighlights = useMemo(
    () => getActivityHighlights(activities),
    [activities],
  );

  const years = useMemo(
    () => [...new Set(activities
      .map((activity) => activity.startDateLocal.slice(0, 4))
      .filter((value) => /^\d{4}$/.test(value)))].sort().reverse(),
    [activities],
  );
  const invalidDateRange = dateRange === "custom" && !!startDate && !!endDate && startDate > endDate;

  const matchingActivities = useMemo(() => {
    let result = filterActivitiesByDateRange(
      filterActivitiesByType(activities, selectedActivityTypes),
      dateRange,
    );
    if (dateRange === "year" && year) {
      result = filterActivitiesByCalendarDate(result, `${year}-01-01`, `${year}-12-31`);
    } else if (dateRange === "custom") {
      result = filterActivitiesByCalendarDate(result, startDate, endDate);
    }
    const query = search.trim().toLocaleLowerCase();
    return query
      ? result.filter((activity) => activity.name.toLocaleLowerCase().includes(query))
      : result;
  }, [activities, selectedActivityTypes, dateRange, year, startDate, endDate, search]);

  const totals = useMemo(() => summarizeActivities(matchingActivities), [matchingActivities]);
  const monthlyTrends = useMemo(() => getMonthlyActivityTrends(matchingActivities), [matchingActivities]);

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    let nextTab: StravaTab;
    if (event.key === "Home") nextTab = "activities";
    else if (event.key === "End") nextTab = "trends";
    else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      nextTab = activeTab === "activities" ? "trends" : "activities";
    } else return;

    event.preventDefault();
    setActiveTab(nextTab);
    (nextTab === "activities" ? activitiesTabRef : trendsTabRef).current?.focus();
  };

  return (
    <>
      <PageTitleH1
        title="Strava Activities"
        description="Strava activities, workouts, and training history."
        keywords="Strava, activities, training, workouts"
      />

      {loading && (
        <div className="text-center my-5">
          <LoadingSpinner />
        </div>
      )}

      {error && <ErrorAlert>{error}</ErrorAlert>}

      {!loading && !error && (
        <>
          {/* Summary */}
          {!invalidDateRange && (
          <section aria-labelledby="strava-summary-heading" className="mb-4">
            <h2 id="strava-summary-heading" className="mb-1"><i className="bi bi-bar-chart-line-fill me-1" aria-hidden="true"></i> Totals</h2>
            {/* Summary cards */}
            <div className="row g-3 mb-0">
              <div className="col-6 col-md-3">
                <div className="card h-100 text-center p-2">
                  <div className="small text-muted">
                    <i className="bi bi-activity text-success strava-summary-icon d-block mb-2" aria-hidden="true"></i>
                    Activities
                  </div>
                  <div className="fs-4 fw-bold mb-0">{totals.count}</div>
                </div>
              </div>
              <div className="col-6 col-md-3">
                <div className="card h-100 text-center p-2">
                  <div className="small text-muted">
                    <i className="bi bi-signpost-2 text-info strava-summary-icon d-block mb-2" aria-hidden="true"></i>
                    Total Distance
                  </div>
                  <div className="fs-4 fw-bold mb-0">
                    {formatDistance(totals.miles, false)}
                  </div>
                </div>
              </div>
              <div className="col-6 col-md-3">
                <div className="card h-100 text-center p-2">
                  <div className="small text-muted">
                    <i className="bi bi-clock text-warning strava-summary-icon d-block mb-2" aria-hidden="true"></i>
                    Total Time
                  </div>
                  <div className="fs-4 fw-bold mb-0">
                    {formatDuration(totals.minutes)}
                  </div>
                </div>
              </div>
              <div className="col-6 col-md-3">
                <div className="card h-100 text-center p-2">
                  <div className="small text-muted">
                    <i className="bi bi-fire text-danger strava-summary-icon d-block mb-2" aria-hidden="true"></i>
                    Total Calories
                  </div>
                  <div className="fs-4 fw-bold mb-0">
                    {totals.calories.toLocaleString("en-GB")} kcal
                  </div>
                </div>
              </div>
            </div>
          </section>
          )}

          <div className="nav nav-tabs strava-tabs" role="tablist" aria-label="Strava views">
            <button
              ref={activitiesTabRef}
              id="strava-activities-tab"
              type="button"
              role="tab"
              aria-selected={activeTab === "activities"}
              aria-controls="strava-activities-panel"
              tabIndex={activeTab === "activities" ? 0 : -1}
              className={`nav-link ${activeTab === "activities" ? "active" : ""}`}
              onClick={() => setActiveTab("activities")}
              onKeyDown={handleTabKeyDown}
            >
              Activities
            </button>
            <button
              ref={trendsTabRef}
              id="strava-trends-tab"
              type="button"
              role="tab"
              aria-selected={activeTab === "trends"}
              aria-controls="strava-trends-panel"
              tabIndex={activeTab === "trends" ? 0 : -1}
              className={`nav-link ${activeTab === "trends" ? "active" : ""}`}
              onClick={() => setActiveTab("trends")}
              onKeyDown={handleTabKeyDown}
            >
              Monthly trends
            </button>
          </div>

          <div className="strava-tab-content mb-4">
          <div
            id="strava-activities-panel"
            role="tabpanel"
            aria-labelledby="strava-activities-tab"
            tabIndex={0}
            hidden={activeTab !== "activities"}
          >
          {/* Activity filters */}
          <div className="row g-3 align-items-start mb-4">
            {activityTypes.length > 0 && (
              <div className="col-12 col-lg-6 col-xl-7">
                <p className="small text-muted fw-semibold text-uppercase mb-2">
                  <i className="bi bi-funnel me-2" aria-hidden="true"></i>
                  Filter by activity
                </p>
                <div role="group" aria-label="Filter by activity type" className="d-flex flex-wrap gap-2">
                  <button
                    type="button"
                    aria-pressed={selectedActivityTypes.length === 0}
                    className={`btn rounded-pill px-3 fw-semibold ${
                      selectedActivityTypes.length === 0
                        ? "btn-dark"
                        : "btn-outline-dark"
                    }`}
                    onClick={() => {
                      setSelectedActivityTypes([]);
                      setVisibleCount(ACTIVITY_BATCH_SIZE);
                    }}
                    title="Show all activities"
                  >
                    All Types ({activities.length})
                  </button>
                  {activityTypes.map(([key, type]) => {
                    const selected = selectedActivityTypes.includes(key);
                    const onColor = type.colorClass.includes("text-") ? "" : "text-white";
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={selected}
                        className={`btn rounded-pill px-3 fw-semibold d-inline-flex align-items-center gap-2 ${
                          selected
                            ? `${type.colorClass} ${onColor} border-0 shadow-sm`
                            : "btn-light border border-2"
                        }`}
                        onClick={() => {
                          setVisibleCount(ACTIVITY_BATCH_SIZE);
                          setSelectedActivityTypes((prev) =>
                            prev.includes(key)
                              ? prev.filter((t) => t !== key)
                              : [...prev, key],
                          );
                        }}
                        title={`${type.label} activities (${type.count})`}
                      >
                        {selected ? (
                          <i className="bi bi-check-lg" aria-hidden="true"></i>
                        ) : (
                          <span className={`badge rounded-pill ${type.colorClass} ${onColor}`}>
                            <i className={`bi ${type.icon}`} aria-hidden="true"></i>
                          </span>
                        )}
                        {type.label} ({type.count})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {activities.length > 0 && (
              <div className="col-12 col-sm-6 col-lg-3 col-xl-2">
                <label
                  htmlFor="strava-date-range"
                  className="small text-muted fw-semibold text-uppercase mb-2 d-block"
                >
                  <i className="bi bi-calendar3 me-2" aria-hidden="true"></i>
                  Date range
                </label>
                <select
                  id="strava-date-range"
                  className="form-select rounded-pill fw-semibold"
                  value={dateRange}
                  onChange={(e) => {
                    const range = e.target.value as DateRangeValue;
                    setDateRange(range);
                    if (range === "year" && !year) setYear(years[0] ?? "");
                    setVisibleCount(ACTIVITY_BATCH_SIZE);
                  }}
                >
                  {DATE_RANGE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {activities.length > 0 && (
              <div className="col-12 col-sm-6 col-lg-3">
                <label htmlFor="strava-search" className="small text-muted fw-semibold text-uppercase mb-2 d-block">
                  Search activity names
                </label>
                <input
                  id="strava-search"
                  type="search"
                  className="form-control"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setVisibleCount(ACTIVITY_BATCH_SIZE);
                  }}
                />
              </div>
            )}
          </div>

          {activities.length > 0 && (
            <div className="d-flex flex-wrap align-items-end gap-3 mb-4">
              {dateRange === "year" && (
                <div>
                  <label htmlFor="strava-year" className="small text-muted fw-semibold text-uppercase mb-2 d-block">
                    Year
                  </label>
                  <select
                    id="strava-year"
                    className="form-select"
                    value={year}
                    onChange={(event) => {
                      setYear(event.target.value);
                      setVisibleCount(ACTIVITY_BATCH_SIZE);
                    }}
                  >
                    {years.map((value) => <option key={value} value={value}>{value}</option>)}
                  </select>
                </div>
              )}
              {dateRange === "custom" && (
                <>
                  <div>
                    <label htmlFor="strava-start-date" className="small text-muted fw-semibold text-uppercase mb-2 d-block">From date</label>
                    <input
                      id="strava-start-date"
                      type="date"
                      className="form-control"
                      value={startDate}
                      aria-invalid={invalidDateRange}
                      aria-describedby={invalidDateRange ? "strava-date-error" : undefined}
                      onChange={(event) => {
                        setStartDate(event.target.value);
                        setVisibleCount(ACTIVITY_BATCH_SIZE);
                      }}
                    />
                  </div>
                  <div>
                    <label htmlFor="strava-end-date" className="small text-muted fw-semibold text-uppercase mb-2 d-block">To date</label>
                    <input
                      id="strava-end-date"
                      type="date"
                      className="form-control"
                      value={endDate}
                      aria-invalid={invalidDateRange}
                      aria-describedby={invalidDateRange ? "strava-date-error" : undefined}
                      onChange={(event) => {
                        setEndDate(event.target.value);
                        setVisibleCount(ACTIVITY_BATCH_SIZE);
                      }}
                    />
                  </div>
                </>
              )}
              <button
                type="button"
                className="btn btn-accent"
                onClick={() => {
                  setSelectedActivityTypes([]);
                  setDateRange("all");
                  setSearch("");
                  setYear("");
                  setStartDate("");
                  setEndDate("");
                  setVisibleCount(ACTIVITY_BATCH_SIZE);
                }}
              >
                Clear filters
              </button>
            </div>
          )}

          {invalidDateRange && (
            <p id="strava-date-error" role="alert">From date must be on or before to date.</p>
          )}

          {!invalidDateRange && (
            <>
              {/* Activities List */}
              <p role="status" className="mb-4">
                {matchingActivities.length} Strava{" "}
                {selectedActivityTypes.length > 0
                  ? `${activityTypes
                      .filter(([key]) => selectedActivityTypes.includes(key))
                      .map(([, type]) => type.label)
                      .join("/")} `
                  : ""}
                {matchingActivities.length === 1 ? "activity" : "activities"} found.
              </p>

              <div className="row g-3">
                {matchingActivities.slice(0, visibleCount).map((activity) => (
                  <StravaActivityCard
                    key={activity.id}
                    activity={activity}
                    highlights={activityHighlights.get(activity.id)}
                  />
                ))}
              </div>
              {matchingActivities.length > ACTIVITY_BATCH_SIZE && (
                <p className="mt-3" role="status">
                  Showing {Math.min(visibleCount, matchingActivities.length)} of {matchingActivities.length} activities.
                </p>
              )}
              {visibleCount < matchingActivities.length && (
                <button
                  type="button"
                  className="btn btn-info"
                  onClick={() => setVisibleCount((count) => count + ACTIVITY_BATCH_SIZE)}
                >
                  Load more activities
                </button>
              )}
            </>
          )}
          </div>

          <div
            id="strava-trends-panel"
            role="tabpanel"
            aria-labelledby="strava-trends-tab"
            tabIndex={0}
            hidden={activeTab !== "trends"}
          >
            {activeTab === "trends" && (
              invalidDateRange ? (
                <p>Correct the date range on the Activities tab to see monthly trends.</p>
              ) : monthlyTrends.length > 0 ? (
                <MonthlyActivityTrends data={monthlyTrends} />
              ) : (
                <p>No monthly trends are available for the selected filters.</p>
              )
            )}
          </div>
          </div>
        </>
      )}

      <BackToTop />
    </>
  );
};
