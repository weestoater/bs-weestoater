import type { Dispatch, SetStateAction } from "react";
import type { ActivityTypeCount } from "../../utils/stravaActivityType";
import {
  DATE_RANGE_OPTIONS,
  type DateRangeValue,
} from "../../utils/stravaDateRange";

interface StravaActivityFiltersProps {
  activityCount: number;
  activityTypes: [string, ActivityTypeCount][];
  selectedActivityTypes: string[];
  setSelectedActivityTypes: Dispatch<SetStateAction<string[]>>;
  dateRange: DateRangeValue;
  setDateRange: Dispatch<SetStateAction<DateRangeValue>>;
  years: string[];
  year: string;
  setYear: Dispatch<SetStateAction<string>>;
  startDate: string;
  setStartDate: Dispatch<SetStateAction<string>>;
  endDate: string;
  setEndDate: Dispatch<SetStateAction<string>>;
  search: string;
  setSearch: Dispatch<SetStateAction<string>>;
  invalidDateRange: boolean;
  visibleCountReset: number;
  setVisibleCount: Dispatch<SetStateAction<number>>;
  onClearFilters: () => void;
}

export function StravaActivityFilters({
  activityCount,
  activityTypes,
  selectedActivityTypes,
  setSelectedActivityTypes,
  dateRange,
  setDateRange,
  years,
  year,
  setYear,
  startDate,
  setStartDate,
  endDate,
  setEndDate,
  search,
  setSearch,
  invalidDateRange,
  visibleCountReset,
  setVisibleCount,
  onClearFilters,
}: StravaActivityFiltersProps) {
  return (
    <>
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
                  setVisibleCount(visibleCountReset);
                }}
                title="Show all activities"
              >
                All Types ({activityCount})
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
                      setVisibleCount(visibleCountReset);
                      setSelectedActivityTypes((previous) =>
                        previous.includes(key)
                          ? previous.filter((typeKey) => typeKey !== key)
                          : [...previous, key],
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

        {activityCount > 0 && (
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
              onChange={(event) => {
                const range = event.target.value as DateRangeValue;
                setDateRange(range);
                if (range === "year" && !year) setYear(years[0] ?? "");
                setVisibleCount(visibleCountReset);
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
        {activityCount > 0 && (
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
                setVisibleCount(visibleCountReset);
              }}
            />
          </div>
        )}
      </div>

      {activityCount > 0 && (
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
                  setVisibleCount(visibleCountReset);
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
                    setVisibleCount(visibleCountReset);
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
                    setVisibleCount(visibleCountReset);
                  }}
                />
              </div>
            </>
          )}
          <button type="button" className="btn btn-info" onClick={onClearFilters}>
            Clear filters
          </button>
        </div>
      )}
    </>
  );
}
