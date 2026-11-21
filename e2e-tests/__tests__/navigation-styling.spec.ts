import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const navigation = [
  { id: "home", label: "Home", path: "/home", parent_id: null, is_group: false, visible: true },
  { id: "tech", label: "Tech", path: "", parent_id: null, is_group: true, visible: true },
  { id: "react", label: "React", path: "/react", parent_id: "tech", is_group: false, visible: true },
];

test.use({ reducedMotion: "reduce" });

const waitForStyles = (page: Page) =>
  page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));

const hoverStyles = async (page: Page, element: Locator) => {
  await element.hover();
  await waitForStyles(page);
  return element.evaluate((target) => {
    const style = getComputedStyle(target);
    return {
      color: style.color,
      background: style.backgroundColor,
      border: style.borderTopColor,
      fontWeight: style.fontWeight,
    };
  });
};

for (const viewport of [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile", width: 390, height: 844 },
]) {
  test(`navigation styling is consistent on ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === "/rest/v1/navigation_items") {
        await route.fulfill({ json: navigation });
      } else if (url.hostname === "localhost" || url.hostname === "127.0.0.1") {
        await route.continue();
      } else {
        await route.abort();
      }
    });

    await page.goto("/");
    if (viewport.name === "mobile") {
      await page.getByRole("button", { name: "Toggle navigation" }).click();
    }

    const home = page.getByRole("link", { name: "Home", exact: true });
    const group = page.getByRole("button", { name: "Tech" });
    await expect(home).toBeVisible();
    const child = page.getByRole("link", { name: "React", exact: true });

    for (const theme of ["light", "dark", "gov-uk", "high-contrast"]) {
      await page.evaluate((selectedTheme) => {
        document.documentElement.dataset.theme = selectedTheme === "high-contrast" ? "dark" : selectedTheme;
        if (selectedTheme === "high-contrast") {
          document.documentElement.dataset.highContrast = "true";
        } else {
          delete document.documentElement.dataset.highContrast;
        }
      }, theme);
      await group.evaluate((button: HTMLButtonElement) => {
        if (button.getAttribute("aria-expanded") !== "true") button.click();
      });
      await expect(child).toBeVisible();
      await waitForStyles(page);

      const styles = await page.evaluate(() => {
        const nav = document.querySelector<HTMLElement>(".navbar")!;
        const homeLink = document.querySelector<HTMLElement>(".navbar-nav > .nav-item > a")!;
        const groupButton = document.querySelector<HTMLElement>(".site-nav-group > button")!;
        const childLink = document.querySelector<HTMLElement>(".site-nav-group .dropdown-item")!;
        const menu = document.querySelector<HTMLElement>(".site-nav-group .dropdown-menu")!;
        const properties = [
          "color", "fontFamily", "fontSize", "fontWeight", "lineHeight",
          "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
          "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth",
          "borderTopLeftRadius",
        ] as const;
        const read = (element: HTMLElement) => {
          const style = getComputedStyle(element);
          return Object.fromEntries(properties.map((property) => [property, style[property]]));
        };
        return {
          home: read(homeLink),
          group: read(groupButton),
          child: read(childLink),
          navbarBackground: getComputedStyle(nav).backgroundColor,
          menuBackground: getComputedStyle(menu).backgroundColor,
        };
      });

      expect(styles.group, `${theme}: group styling`).toEqual(styles.home);
      expect(styles.child, `${theme}: submenu styling`).toEqual(styles.home);
      expect(styles.menuBackground, `${theme}: menu background`).toBe(styles.navbarBackground);

      const homeHover = await hoverStyles(page, home);
      expect(await hoverStyles(page, group), `${theme}: group hover`).toEqual(homeHover);
      await group.evaluate((button: HTMLButtonElement) => {
        if (button.getAttribute("aria-expanded") !== "true") button.click();
      });
      expect(await hoverStyles(page, child), `${theme}: submenu hover`).toEqual(homeHover);

      await group.focus();
      await page.keyboard.press("Tab");
      await expect(child).toBeFocused();
      const focus = await child.evaluate((element) => {
        const style = getComputedStyle(element);
        return { outlineStyle: style.outlineStyle, outlineWidth: style.outlineWidth, outlineColor: style.outlineColor, color: style.color };
      });
      expect(focus.outlineStyle, `${theme}: focus outline`).toBe("solid");
      expect(parseFloat(focus.outlineWidth), `${theme}: focus outline width`).toBeGreaterThan(0);
      expect(focus.outlineColor, `${theme}: focus outline colour`).toBe(focus.color);

      const results = await new AxeBuilder({ page }).include('nav[aria-label="Main navigation"]').analyze();
      expect(results.violations, `${theme}: navigation accessibility`).toEqual([]);
      await page.mouse.move(0, 0);
      await child.blur();

      if (viewport.name === "mobile") {
        const toggle = page.getByRole("button", { name: "Toggle navigation" });
        await toggle.focus();
        const toggleFocus = await toggle.evaluate((element) => {
          const style = getComputedStyle(element);
          return { outlineStyle: style.outlineStyle, outlineColor: style.outlineColor, color: style.color };
        });
        expect(toggleFocus.outlineStyle, `${theme}: mobile toggle focus`).toBe("solid");
        expect(toggleFocus.outlineColor, `${theme}: mobile toggle focus colour`).toBe(toggleFocus.color);
        await toggle.blur();
      }
    }
  });
}
