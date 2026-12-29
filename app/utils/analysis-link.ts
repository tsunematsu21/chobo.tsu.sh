import type { Definition, Drill } from "./explore";
import type { Range } from "./period";

export type AnalysisLink = {
  definition: Definition;
  period: Range;
  drill?: Drill;
  label: string;
  selectedLabel: string;
};

// Temporary detail-view state is kept in memory while editing the saved widget.
export type DetailViewState = {
  definition: Definition;
  period: Range;
  drill?: Drill;
  showFilters: boolean;
};
