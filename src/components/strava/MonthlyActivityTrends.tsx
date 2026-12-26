import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import type { AgCartesianChartOptions } from "ag-charts-community";
import { SkeletonChart } from "../global/SkeletonLoaders";
import { formatDistance } from "../../utils/stravaFormat";
import type { MonthlyActivityTrend } from "../../utils/stravaStats";

const AgCharts = lazy(() =>
  Promise.all([
    import("../../utils/agChartsSetup"),
    import("ag-charts-react"),
  ]).then(([, module]) => ({ default: module.AgCharts })),
);

interface MonthlyActivityTrendsProps {
  data: MonthlyActivityTrend[];
  onSelectMonth: (month: MonthlyActivityTrend) => void;
  disabled?: boolean;
}

export function MonthlyActivityTrends({ data, onSelectMonth, disabled = false }: MonthlyActivityTrendsProps) {
  const [theme, setTheme] = useState(() =>
    document.documentElement.getAttribute("data-theme"),
  );

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setTheme(document.documentElement.getAttribute("data-theme"));
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => observer.disconnect();
  }, []);

  const options = useMemo<AgCartesianChartOptions<MonthlyActivityTrend>>(() => {
    const dark = theme === "dark";
    const text = dark ? "#c9d1d9" : "#212529";
    const grid = dark ? "#30363d" : "#dee2e6";
    const distance = dark ? "#ffb84d" : "#a34700";
    const tooltip = {
      interaction: { enabled: true },
      renderer: ({ datum }: { datum: MonthlyActivityTrend }) => ({
        title: datum.label,
        data: [
          { label: "Activities", value: datum.count },
          { label: "Distance", value: formatDistance(datum.miles, false) },
          { label: "Average distance", value: formatDistance(datum.count ? datum.miles / datum.count : null, false) },
        ],
      }),
    };
    return {
      height: 400,
      data,
      background: { fill: "transparent" },
      series: [
        { type: "bar", xKey: "label", yKey: "count", yName: "Activities", fill: dark ? "#70b4ff" : "#2163a0", cursor: disabled ? "default" : "pointer", tooltip },
        { type: "line", xKey: "label", yKey: "miles", yKeyAxis: "right", yName: "Distance (mi)", stroke: distance, marker: { fill: distance, stroke: distance }, cursor: disabled ? "default" : "pointer", tooltip },
      ],
      listeners: {
        seriesNodeClick: ({ datum }) => {
          if (!disabled) onSelectMonth(datum);
        },
      },
      axes: {
        x: { type: "category", position: "bottom", label: { color: text, rotation: 45 } },
        y: {
          type: "number",
          position: "left",
          min: 0,
          title: { text: "Activities", color: text },
          label: { color: text },
          gridLine: { style: [{ stroke: grid }] },
        },
        right: {
          type: "number",
          position: "right",
          min: 0,
          title: { text: "Distance (mi)", color: text },
          label: { color: text },
          gridLine: { style: [{ stroke: grid }] },
        },
      },
      legend: { position: "bottom", item: { label: { color: text } } },
    };
  }, [data, theme, onSelectMonth, disabled]);

  return (
    <section aria-labelledby="monthly-trends-heading" className="mb-4">
      <h2 id="monthly-trends-heading">Monthly trends</h2>
      <p>Activity count and distance for the selected filters. Months without activities are omitted.</p>
      <p>Hover over a bar or point for a summary. Select one to view its activities, or use the table below.</p>
      <Suspense fallback={<SkeletonChart />}>
        <AgCharts options={options} />
      </Suspense>
      <details>
        <summary>View monthly trends as a table</summary>
        <div className="table-responsive">
          <table className="table">
            <caption>Monthly activity count and distance</caption>
            <thead>
              <tr><th scope="col">Month</th><th scope="col">Activities</th><th scope="col">Distance</th><th scope="col">Average distance</th><th scope="col">View activities</th></tr>
            </thead>
            <tbody>
              {data.map((month) => (
                <tr key={month.month}>
                  <th scope="row">{month.label}</th>
                  <td>{month.count}</td>
                  <td>{formatDistance(month.miles, false)}</td>
                  <td>{formatDistance(month.count ? month.miles / month.count : null, false)}</td>
                  <td><button type="button" className="btn btn-info" disabled={disabled} onClick={() => onSelectMonth(month)}>View {month.label} activities</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
