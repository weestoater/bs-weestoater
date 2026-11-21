import type { Page } from "@playwright/test";

export const navigation = [
  { id: "home", label: "Home", path: "/home", parent_id: null, is_group: false, visible: true },
  { id: "about", label: "About", path: "/about", parent_id: null, is_group: false, visible: true },
  { id: "tech", label: "Tech", path: "", parent_id: null, is_group: true, visible: true },
  { id: "play", label: "Play", path: "", parent_id: null, is_group: true, visible: true },
  { id: "a11y", label: "A11y", path: "/a11y", parent_id: "tech", is_group: false, visible: true },
  { id: "agile", label: "Agile", path: "/agile", parent_id: "tech", is_group: false, visible: true },
  { id: "react", label: "React", path: "/react", parent_id: "tech", is_group: false, visible: true },
  { id: "football", label: "Football", path: "/football", parent_id: "play", is_group: false, visible: true },
  { id: "landie", label: "Landie", path: "/landie", parent_id: "play", is_group: false, visible: true },
];

export async function mockNavigation(page: Page) {
  await page.route("**/rest/v1/navigation_items**", (route) =>
    route.fulfill({ json: navigation }),
  );
}
