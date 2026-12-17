import { ModuleRegistry } from "ag-charts-community";
import { BarSeriesModule } from "ag-charts-community";
import { LineSeriesModule } from "ag-charts-community";
import { NumberAxisModule } from "ag-charts-community";
import { CategoryAxisModule } from "ag-charts-community";
import { LegendModule } from "ag-charts-community";

ModuleRegistry.registerModules([
  BarSeriesModule,
  LineSeriesModule,
  NumberAxisModule,
  CategoryAxisModule,
  LegendModule,
]);

// Export a marker to ensure this file is imported
export const AG_CHARTS_INITIALIZED = true;
