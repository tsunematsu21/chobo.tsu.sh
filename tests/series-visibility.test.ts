import { expect, it } from "vitest";
import { computed } from "vue";
import { useSeriesVisibility } from "../app/components/-useSeriesVisibility";

it("applies bulk changes only to matching series", () => {
  const { hidden, toggle, setVisible } = useSeriesVisibility();
  const visible = computed(() =>
    ["a", "b", "c"].filter((id) => !hidden.value.has(id)),
  );

  expect(visible.value).toEqual(["a", "b", "c"]);
  toggle("a", false);
  expect(visible.value).toEqual(["b", "c"]);
  setVisible(["b", "c"], false);
  expect(visible.value).toEqual([]);
  setVisible(["b", "c"], true);
  expect(visible.value).toEqual(["b", "c"]);
  toggle("a", true);
  expect(visible.value).toEqual(["a", "b", "c"]);
});

it("replaces the hidden accounts without affecting another report", () => {
  const report = useSeriesVisibility();
  const other = useSeriesVisibility();
  report.toggle("previous", false);
  report.resetHidden(["bank", "cash"]);
  expect(report.hidden.value).toEqual(new Set(["bank", "cash"]));
  expect(other.hidden.value.size).toBe(0);
  report.resetHidden();
  expect(report.hidden.value.size).toBe(0);
});
