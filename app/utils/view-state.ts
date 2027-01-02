import type { Axis, Filter, Metric } from "./basic-report";
import type { Scope } from "./explore";
import type { Range } from "./period";

export type ReportViewState = {
  period: Range;
  metric: Metric;
  filters: Filter[];
  delta: boolean;
  breakdownMonth?: string;
  axis: Axis;
  graph: string;
  overviewMetric: "positive" | "negative";
  balanceMode: "balance" | "change";
};

export type TransactionViewState = {
  period: Range;
  scope: Scope;
  search: string;
};
