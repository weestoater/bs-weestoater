import type { Page } from "@playwright/test";

export const accessibilityPages = [
  { name: "Home", url: "/#/" },
  { name: "Home alias", url: "/#/home" },
  { name: "About", url: "/#/about" },
  { name: "Accessibility", url: "/#/a11y" },
  { name: "Agile", url: "/#/agile" },
  { name: "Books", url: "/#/books" },
  { name: "Landie", url: "/#/landie" },
  { name: "Football", url: "/#/football" },
  { name: "2020-21 Season", url: "/#/season/2020-21" },
  { name: "2021-22 Season", url: "/#/season/2021-22" },
  { name: "2022-23 Season", url: "/#/season/2022-23" },
  { name: "2023-24 Season", url: "/#/season/2023-24" },
  { name: "2024-25 Season", url: "/#/season/2024-25" },
  { name: "React", url: "/#/react" },
  { name: "Slimming World", url: "/#/sw" },
  { name: "Strava", url: "/#/strava" },
  { name: "Garmin Activities", url: "/#/garmin" },
  { name: "Icon Test", url: "/#/icon-test" },
  { name: "Admin Login", url: "/#/admin/login" },
  { name: "Not Found", url: "/#/not-a-real-page" },
];

export const accessibilityThemes = [
  "Light",
  "Dark",
  "High Contrast",
  "Gov UK",
] as const;

export const wcagTags = [
  "wcag2a",
  "wcag2aa",
  "wcag21a",
  "wcag21aa",
  "wcag22a",
  "wcag22aa",
  "best-practice",
];

const stravaActivity = {
  id: 1001,
  name: "Accessibility Test Run",
  sport_type: "Run",
  start_date_local: "2024-01-01T09:00:00Z",
  distance_m: 5000,
  moving_time_s: 1800,
  elevation_gain_m: 40,
  average_speed_ms: 2.78,
  average_heartrate: 140,
  max_heartrate: 165,
  summary_polyline: null,
  calories: 350,
  description: "Accessibility test activity details.",
  detailed_polyline: null,
};

export async function visitAccessibilityPage(page: Page, url: string) {
  if (url === "/#/strava") {
    await page.route("**/rest/v1/strava_activities**", async (route) => {
      const isActivityDetail = new URL(route.request().url()).searchParams.has(
        "id",
      );
      await route.fulfill({
        json: isActivityDetail ? stravaActivity : [stravaActivity],
      });
    });
  }

  await page.goto(url);
  await page.getByRole("heading").first().waitFor({ state: "visible" });

  if (url === "/#/strava") {
    await page.getByText("1 Strava activity found.").waitFor({
      state: "visible",
    });
  }
}
