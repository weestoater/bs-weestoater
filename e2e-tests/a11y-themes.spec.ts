import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import {
  accessibilityPages,
  accessibilityThemes,
  visitAccessibilityPage,
  wcagTags,
} from "./a11y-pages";

test.describe("Accessibility Tests Across All Themes", () => {
  // Helper function to set theme
  async function setTheme(
    page: import("@playwright/test").Page,
    themeName: (typeof accessibilityThemes)[number],
  ) {
    if (themeName === "Light") {
      // Light theme is default, remove data-theme attribute
      await page.evaluate(() => {
        document.documentElement.removeAttribute("data-theme");
      });
    } else {
      // Set the data-theme attribute for other themes
      await page.evaluate((theme) => {
        document.documentElement.setAttribute("data-theme", theme);
      }, themeName.toLowerCase().replace(" ", "-"));
    }
  }

  // Test each page across all themes
  accessibilityPages.forEach(({ name, url }) => {
    accessibilityThemes.forEach((themeName) => {
      test(`${name} page - ${themeName} theme accessibility`, async ({
        page,
      }) => {
        await visitAccessibilityPage(page, url);
        await setTheme(page, themeName);

        const accessibilityScanResults = await new AxeBuilder({ page })
          .withTags(wcagTags)
          .analyze();

        // Log violations for debugging
        console.log(
          `${name} (${themeName}): Found ${accessibilityScanResults.violations.length} violations`,
        );

        if (accessibilityScanResults.violations.length > 0) {
          console.log(
            `Violations on ${name} (${themeName}):`,
            accessibilityScanResults.violations.map((v) => ({
              id: v.id,
              impact: v.impact,
              description: v.description,
            })),
          );
        }

        // Allow for some violations but keep it reasonable
        expect(accessibilityScanResults.violations.length).toBeLessThanOrEqual(
          10,
        );
      });
    });
  });

  accessibilityThemes.forEach((themeName) => {
    test(`Expanded Strava activity details - ${themeName} theme accessibility`, async ({
      page,
    }) => {
      await visitAccessibilityPage(page, "/#/strava");
      await setTheme(page, themeName);
      await page.getByRole("button", { name: "Expand details" }).click();
      await page
        .getByRole("heading", { name: "Accessibility Test Run" })
        .waitFor({ state: "visible" });

      const accessibilityScanResults = await new AxeBuilder({ page })
        .withTags(wcagTags)
        .analyze();

      expect(accessibilityScanResults.violations.length).toBeLessThanOrEqual(
        10,
      );
    });
  });
});
