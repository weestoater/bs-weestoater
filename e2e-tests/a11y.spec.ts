import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import {
  accessibilityPages,
  visitAccessibilityPage,
  wcagTags,
} from "./a11y-pages";
import { expectNoSeriousA11yViolations } from "./a11y-assertions";

test.describe("Accessibility Tests for All Pages", () => {
  // Test each page for accessibility violations
  accessibilityPages.forEach(({ name, url }) => {
    test(`${name} should have minimal A11y defects`, async ({ page }) => {
      await visitAccessibilityPage(page, url);

      const accessibilityScanResults = await new AxeBuilder({ page })
        .withTags(wcagTags)
        .analyze();
      expectNoSeriousA11yViolations(
        accessibilityScanResults.violations,
        `${name} page`,
      );

      // Log violations for debugging
      console.log(
        `${name} page: Found ${accessibilityScanResults.violations.length} accessibility violations`,
      );

      if (accessibilityScanResults.violations.length > 0) {
        console.log(
          `Violations on ${name} page:`,
          accessibilityScanResults.violations.map((v) => ({
            id: v.id,
            impact: v.impact,
            description: v.description,
            nodes: v.nodes.length,
          })),
        );
      }

      // Allow for some violations but keep it reasonable
      expect(accessibilityScanResults.violations.length).toBeLessThanOrEqual(
        10,
      );
    });
  });

  // Detailed test for Slimming World page specifically
  test("Slimming World page detailed accessibility analysis", async ({
    page,
  }) => {
    await visitAccessibilityPage(page, "/#/sw");

    const accessibilityScanResults = await new AxeBuilder({ page })
      .withTags(wcagTags)
      .analyze();
    expectNoSeriousA11yViolations(
      accessibilityScanResults.violations,
      "Slimming World page",
    );

    console.log(`\n=== SLIMMING WORLD PAGE ACCESSIBILITY ANALYSIS ===`);
    console.log(
      `Total violations: ${accessibilityScanResults.violations.length}`,
    );

    if (accessibilityScanResults.violations.length > 0) {
      accessibilityScanResults.violations.forEach((violation, index) => {
        console.log(`\n--- Violation ${index + 1} ---`);
        console.log(`ID: ${violation.id}`);
        console.log(`Impact: ${violation.impact}`);
        console.log(`Description: ${violation.description}`);
        console.log(`Help: ${violation.help}`);
        console.log(`Help URL: ${violation.helpUrl}`);
        console.log(`Affected elements: ${violation.nodes.length}`);

        violation.nodes.forEach((node, nodeIndex) => {
          console.log(`  Element ${nodeIndex + 1}:`);
          console.log(`    HTML: ${node.html}`);
          console.log(`    Target: ${node.target.join(", ")}`);
          console.log(`    Failure summary: ${node.failureSummary}`);
        });
      });
    }

    // More lenient for detailed analysis
    expect(accessibilityScanResults.violations.length).toBeLessThanOrEqual(15);
  });

  test("Strava sync admin route requires authentication", async ({ page }) => {
    await page.goto("/#/admin/strava");
    await expect(
      page.getByRole("heading", { name: "Admin Login" }),
    ).toBeVisible();
  });

  test("Strava totals use a valid description list", async ({ page }) => {
    await visitAccessibilityPage(page, "/#/strava");

    const { violations } = await new AxeBuilder({ page })
      .withTags(wcagTags)
      .analyze();
    expectNoSeriousA11yViolations(violations, "Strava page");

    expect(
      violations.filter(
        ({ id }) => id === "definition-list" || id === "dlitem",
      ),
    ).toEqual([]);
  });
});
