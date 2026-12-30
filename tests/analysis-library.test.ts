import { expect, test } from "vitest";
import { useAnalysisLibrary } from "../app/composables/useAnalysisLibrary";
import { useDashboard } from "../app/composables/useDashboard";
import { editSignature } from "../app/utils/edit-state";
import { copyDefinition, preset } from "../app/utils/explore";

test("library default pins reproduce the previous dashboard's definitions", () => {
  const library = useAnalysisLibrary();
  const old = useDashboard();
  expect(library.widgets.value.map(copyDefinition)).toEqual(
    old.widgets.value.map(copyDefinition),
  );
  expect(library.analyses.value.every((item) => item.builtin)).toBe(true);
});

test("custom analysis creation, pinning, definition editing, and placement are independent", () => {
  const library = useAnalysisLibrary();
  const id = library.create(preset("expense"));
  expect(library.pinnedIds.value).not.toContain(id);
  library.pin(id);
  library.pin(id);
  expect(library.pinnedIds.value.filter((pin) => pin === id)).toHaveLength(1);
  const index = library.pinnedIds.value.indexOf(id);
  library.resize(index, 3);
  expect(library.find(id)?.definition.width).toBe(1);
  expect(
    library.update(
      id,
      { ...preset("income"), name: "改名" },
      { start: "2026-01", end: "2026-01" },
    ),
  ).toBe(true);
  expect(
    library.widgets.value.find((widget) => widget.id === id),
  ).toMatchObject({
    name: "改名",
    width: 3,
    period: { start: "2026-01", end: "2026-01" },
  });
  library.unpin(id);
  expect(library.find(id)?.definition.name).toBe("改名");
  library.pin(id);
  expect(library.removeAnalysis(id)).toBe(true);
  expect(library.pinnedIds.value).not.toContain(id);
  expect(library.find(id)).toBeUndefined();
});

test("builtins cannot be overwritten or deleted, but custom copies are independent", () => {
  const library = useAnalysisLibrary();
  const item = library.find(1);
  if (!item) throw new Error("initial analysis missing");
  const before = editSignature(item);
  expect(library.update(1, preset("cash"))).toBe(false);
  expect(library.removeAnalysis(1)).toBe(false);
  const id = library.create(item.definition);
  library.update(id, preset("cash"));
  expect(editSignature(library.find(1))).toBe(before);
});

test("home layout draft rollback and reset never remove saved analyses", () => {
  const library = useAnalysisLibrary();
  const id = library.create(preset("all", "none", "number"));
  library.pin(id);
  const before = editSignature(library.widgets.value);
  library.begin();
  library.setPins([id, id, 2]);
  expect(library.pinnedIds.value).toEqual([2, id]);
  expect(library.removeAnalysis(id)).toBe(false);
  expect(library.dirty.value).toBe(true);
  library.finish(true);
  expect(editSignature(library.widgets.value)).toBe(before);
  library.resetCurrent();
  expect(library.pinnedIds.value).not.toContain(id);
  expect(library.find(id)).toBeDefined();
});
