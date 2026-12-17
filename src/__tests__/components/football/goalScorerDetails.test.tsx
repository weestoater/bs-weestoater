import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { GoalScorerDetails } from "../../../components/football/goalScorerDetails";

const chart = vi.hoisted(() => vi.fn());

vi.mock("ag-charts-react", () => ({
  AgCharts: (props: { options: unknown }) => {
    chart(props.options);
    return null;
  },
}));

describe("GoalScorerDetails chart", () => {
  it("uses v15 axes and tooltip options for goals and assists", () => {
    render(<GoalScorerDetails details={[{ player: "Jane Smith", goals: 3, assists: 2 }]} />);

    const options = chart.mock.lastCall?.[0];
    expect(options.axes).toMatchObject({
      x: { type: "category", position: "left" },
      y: { type: "number", position: "bottom", title: { text: "Count" } },
    });
    expect(options.series[0].tooltip.renderer({
      datum: { player: "Smith", goals: 3 },
      xKey: "player",
      yKey: "goals",
    })).toEqual({ title: "Smith", data: [{ value: 3 }] });
    expect(options.series[1].tooltip.renderer({
      datum: { player: "Smith", assists: 2 },
      xKey: "player",
      yKey: "assists",
    })).toEqual({ title: "Smith", data: [{ value: 2 }] });
  });
});
