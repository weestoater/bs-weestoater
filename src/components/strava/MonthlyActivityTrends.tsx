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
}

export function MonthlyActivityTrends({ data }: MonthlyActivityTrendsProps) {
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
    return {
      height: 400,
      data,
      background: { fill: "transparent" },
      series: [
        { type: "bar", xKey: "label", yKey: "count", yName: "Activities", fill: dark ? "#70b4ff" : "#2163a0" },
        { type: "line", xKey: "label", yKey: "miles", yKeyAxis: "right", yName: "Distance (mi)", stroke: distance, marker: { fill: distance, stroke: distance } },
      ],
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
  }, [data, theme]);

  return (
    <section aria-labelledby="monthly-trends-heading" className="mb-4">
      <h2 id="monthly-trends-heading">Monthly trends</h2>
      <p>Activity count and distance for the selected filters. Months without activities are omitted.</p>
      <Suspense fallback={<SkeletonChart />}>
        <AgCharts options={options} />
      </Suspense>
      <details>
        <summary>View monthly trends as a table</summary>
        <div className="table-responsive">
          <table className="table">
            <caption>Monthly activity count and distance</caption>
            <thead>
              <tr><th scope="col">Month</th><th scope="col">Activities</th><th scope="col">Distance</th></tr>
            </thead>
            <tbody>
              {data.map((month) => (
                <tr key={month.month}>
                  <th scope="row">{month.label}</th>
                  <td>{month.count}</td>
                  <td>{formatDistance(month.miles, false)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
