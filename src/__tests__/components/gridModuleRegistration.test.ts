import { afterEach, describe, expect, it, vi } from "vitest";

const grid = vi.hoisted(() => ({
  registerModules: vi.fn(),
  rowModel: { name: "rowModel" },
  textFilter: { name: "textFilter" },
  numberFilter: { name: "numberFilter" },
  validation: { name: "validation" },
}));

vi.mock("ag-grid-community", () => ({
  ModuleRegistry: { registerModules: grid.registerModules },
  ClientSideRowModelModule: grid.rowModel,
  TextFilterModule: grid.textFilter,
  NumberFilterModule: grid.numberFilter,
  ValidationModule: grid.validation,
  themeAlpine: {},
}));

const grids = [
  {
    name: "goal scorers",
    load: () => import("../../components/football/goalScorersGrid"),
  },
  {
    name: "weight history",
    load: () => import("../../components/sw/WeightHistoryGrid"),
  },
];

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  vi.clearAllMocks();
});

describe.each(grids)("$name grid module registration", ({ load }) => {
  it.each([true, false])(
    "registers the appropriate modules when DEV is %s",
    async (dev) => {
      vi.stubEnv("DEV", dev);
      await load();

      expect(grid.registerModules).toHaveBeenCalledWith([
        grid.rowModel,
        grid.textFilter,
        grid.numberFilter,
      ]);
      const registered = grid.registerModules.mock.calls.flatMap(
        ([modules]) => modules,
      );
      expect(registered.includes(grid.validation)).toBe(dev);
    },
  );
});
