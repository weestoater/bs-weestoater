import { expect } from "@playwright/test";

type AxeViolation = {
  id: string;
  impact?: string | null;
  nodes?: {
    target: string[];
    failureSummary?: string | null;
  }[];
};

export function expectNoSeriousA11yViolations(
  violations: AxeViolation[],
  context = "Accessibility scan",
) {
  const seriousViolations = violations.filter(
    ({ impact }) => impact === "serious" || impact === "critical",
  );
  expect(
    seriousViolations.map(({ id, nodes }) => ({
      id,
      nodes: nodes?.map(({ target, failureSummary }) => ({
        target,
        failureSummary,
      })),
    })),
    `${context} must have no serious or critical violations`,
  ).toEqual([]);
}
