import {
  useDeferredValue,
  useEffect,
  useRef,
  useState,
} from "react";
import type { KeyboardEvent } from "react";
import { PageTitleH1 } from "../components/global/pageTitleHeading";
import { BackToTop } from "../components/global/BackToTop";
import { ErrorAlert } from "../components/global/ErrorAlert";
import { SkeletonCard } from "../components/global/SkeletonLoaders";

import { StravaActivityCard } from "../components/strava/StravaActivityCard";
import { StravaActivityFilters } from "../components/strava/StravaActivityFilters";
import { MonthlyActivityTrends } from "../components/strava/MonthlyActivityTrends";
import { fetchStravaActivityPage, type StravaActivityPage, type StravaPageCursor } from "../utils/stravaApi";
import type { DateRangeValue } from "../utils/stravaDateRange";
import { formatDistance, formatDuration } from "../utils/stravaFormat";

const ACTIVITY_BATCH_SIZE = 21;
type StravaTab = "activities" | "trends";

export const StravaPage = () => {
  const [page, setPage] = useState<StravaActivityPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [selectedActivityTypes, setSelectedActivityTypes] = useState<string[]>([]);
  const [dateRange, setDateRange] = useState<DateRangeValue>("all");
  const [search, setSearch] = useState("");
  const [year, setYear] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [selectedMonth, setSelectedMonth] = useState<{ month: string; label: string } | null>(null);
  const deferredSearch = useDeferredValue(search);
  const [visibleCount, setVisibleCount] = useState(ACTIVITY_BATCH_SIZE);
  const [activeTab, setActiveTab] = useState<StravaTab>("activities");
  const activitiesTabRef = useRef<HTMLButtonElement>(null);
  const trendsTabRef = useRef<HTMLButtonElement>(null);
  const lastActivityRef = useRef<StravaPageCursor | undefined>(undefined);
  const invalidDateRange = dateRange === "custom" && !!startDate && !!endDate && startDate > endDate;

  useEffect(() => {
    if (invalidDateRange) return;
    let cancelled = false;
    const controller = new AbortController();
    const offset = visibleCount - ACTIVITY_BATCH_SIZE;
    setLoading(true);
    setError(null);
    fetchStravaActivityPage({
      types: selectedActivityTypes,
      search: deferredSearch,
      range: dateRange,
      year,
      startDate,
      endDate,
      month: selectedMonth?.month,
    }, offset, ACTIVITY_BATCH_SIZE, controller.signal, offset > 0 ? lastActivityRef.current : undefined)
      .then((data) => {
        if (!cancelled) {
          const last = data.activities[data.activities.length - 1];
          lastActivityRef.current = last ? { id: last.id, startDateLocal: last.startDateLocal } : undefined;
          setPage((previous) => offset > 0 && previous ? {
            ...data,
            activities: [...previous.activities, ...data.activities],
            highlights: new Map([...previous.highlights, ...data.highlights]),
          } : data);
        }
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
      controller.abort();
    };
  }, [selectedActivityTypes, deferredSearch, dateRange, year, startDate, endDate, selectedMonth, visibleCount, invalidDateRange, retry]);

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

      <p className="visually-hidden" role="status">
        {loading && !page ? "Loading Strava activities..." : ""}
      </p>
      {loading && !page && (
        <div aria-busy="true">
          <div className="row g-3 mb-4" aria-hidden="true">
            {[0, 1, 2, 3].map((item) => (
              <div className="col-6 col-md-3" key={item}>
                <div className="card p-2"><div className="skeleton skeleton-stat"></div></div>
              </div>
            ))}
          </div>
          <div className="row g-3">
            {[0, 1, 2].map((item) => (
              <div className="col-lg-4" key={item}><SkeletonCard decorative /></div>
            ))}
          </div>
        </div>
      )}

      {error && <ErrorAlert>{error}</ErrorAlert>}
      {error && <button type="button" className="btn btn-info" onClick={() => setRetry((value) => value + 1)}>Retry</button>}

      {page && (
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
                  <div className="fs-4 fw-bold mb-0">{page.totals.count}</div>
                </div>
              </div>
              <div className="col-6 col-md-3">
                <div className="card h-100 text-center p-2">
                  <div className="small text-muted">
                    <i className="bi bi-signpost-2 text-info strava-summary-icon d-block mb-2" aria-hidden="true"></i>
                    Total Distance
                  </div>
                  <div className="fs-4 fw-bold mb-0">
                    {formatDistance(page.totals.miles, false)}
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
                    {formatDuration(page.totals.minutes)}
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
                    {page.totals.calories.toLocaleString("en-GB")} kcal
                  </div>
                </div>
              </div>
            </div>
          </section>
          )}

          {selectedMonth && (
            <p>
              Showing {selectedMonth.label} within the selected filters.{" "}
              <button type="button" className="btn btn-info" onClick={() => {
                setSelectedMonth(null);
                setVisibleCount(ACTIVITY_BATCH_SIZE);
                (activeTab === "activities" ? activitiesTabRef : trendsTabRef).current?.focus();
              }}>Clear month</button>
            </p>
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
            aria-busy={loading || search !== deferredSearch}
          >
          <StravaActivityFilters
            activityCount={page.activityCount}
            activityTypes={page.activityTypes}
            selectedActivityTypes={selectedActivityTypes}
            setSelectedActivityTypes={setSelectedActivityTypes}
            dateRange={dateRange}
            setDateRange={setDateRange}
            years={page.years}
            year={year}
            setYear={setYear}
            startDate={startDate}
            setStartDate={setStartDate}
            endDate={endDate}
            setEndDate={setEndDate}
            search={search}
            setSearch={setSearch}
            invalidDateRange={invalidDateRange}
            visibleCountReset={ACTIVITY_BATCH_SIZE}
            setVisibleCount={setVisibleCount}
            onClearFilters={() => {
              setSelectedActivityTypes([]);
              setDateRange("all");
              setSearch("");
              setYear("");
              setStartDate("");
              setEndDate("");
              setSelectedMonth(null);
              setVisibleCount(ACTIVITY_BATCH_SIZE);
            }}
          />

          {invalidDateRange && (
            <p id="strava-date-error" role="alert">From date must be on or before to date.</p>
          )}

          {!invalidDateRange && (
            <>
              {/* Activities List */}
              <p role="status" className="mb-4">
                {page.totals.count} Strava{" "}
                {selectedActivityTypes.length > 0
                  ? `${page.activityTypes
                      .filter(([key]) => selectedActivityTypes.includes(key))
                      .map(([, type]) => type.label)
                      .join("/")} `
                  : ""}
                {page.totals.count === 1 ? "activity" : "activities"} found.
              </p>

              <div className="row g-3">
                {page.activities.map((activity) => (
                  <StravaActivityCard
                    key={activity.id}
                    activity={activity}
                    highlights={page.highlights.get(activity.id)}
                  />
                ))}
              </div>
              {page.totals.count > ACTIVITY_BATCH_SIZE && (
                <p className="mt-3" role="status">
                  Showing {page.activities.length} of {page.totals.count} activities.
                </p>
              )}
              {page.activities.length < page.totals.count && (
                <button
                  type="button"
                  className="btn btn-info"
                  disabled={loading || !!error || search !== deferredSearch}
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
              ) : page.monthlyTrends.length > 0 ? (
                <MonthlyActivityTrends
                  data={page.monthlyTrends}
                  disabled={loading || search !== deferredSearch || !!error}
                  onSelectMonth={(month) => {
                    setSelectedMonth({ month: month.month, label: month.label });
                    setVisibleCount(ACTIVITY_BATCH_SIZE);
                    setActiveTab("activities");
                    activitiesTabRef.current?.focus();
                  }}
                />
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
