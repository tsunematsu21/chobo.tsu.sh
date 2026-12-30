import { expect, test } from "vitest";
import { useDashboard } from "../app/composables/useDashboard";
import { editSignature, sameRange } from "../app/utils/edit-state";

test("edit signatures ignore object insertion order and omitted undefined values", () => {
  expect(editSignature({ b: [1, 2], a: "name", c: undefined })).toBe(
    editSignature({ a: "name", b: [1, 2] }),
  );
  expect(editSignature({ b: [2, 1], a: "name" })).not.toBe(
    editSignature({ a: "name", b: [1, 2] }),
  );
});

test("range changes include the all-period flag but ignore false versus omitted", () => {
  const range = { start: "2026-01", end: "2026-03" };
  expect(sameRange(range, { ...range, all: false })).toBe(true);
  expect(sameRange(range, { ...range, all: true })).toBe(false);
  expect(sameRange(range, { ...range, end: "2026-04" })).toBe(false);
});

test("dashboard draft detects actual edits, not board selection, and clears on revert", () => {
  const d = useDashboard();
  d.begin();
  expect(d.dirty.value).toBe(false);
  d.activeBoard.value = "income";
  expect(d.dirty.value).toBe(false);
  d.renameBoard("仮名");
  expect(d.dirty.value).toBe(true);
  d.renameBoard("収支");
  expect(d.dirty.value).toBe(false);
  d.duplicate(0);
  expect(d.dirty.value).toBe(true);
  d.finish(true);
  expect(d.dirty.value).toBe(false);
  expect(d.activeBoard.value).toBe("all");
});

test("dashboard dirty comparison includes widget content and placement", () => {
  const d = useDashboard();
  d.begin();
  d.resize(0, 2);
  expect(d.dirty.value).toBe(true);
  d.finish(false);
  expect(d.dirty.value).toBe(false);
  d.begin();
  expect(d.dirty.value).toBe(false);
  d.editingId.value = d.widgets.value[0]?.id;
  const widget = d.widgets.value[0];
  if (widget) d.save({ ...widget, name: "変更" });
  expect(d.dirty.value).toBe(true);
  d.finish(true);
  expect(d.widgets.value[0]?.name).not.toBe("変更");
});

test("saving an unchanged widget does not dirty a dashboard through implicit slots", () => {
  const d = useDashboard();
  d.begin();
  const widget = d.widgets.value[0];
  if (!widget) throw new Error("Expected a default widget");
  d.editingId.value = widget.id;
  d.save(widget);
  expect(d.dirty.value).toBe(false);
});

test("resetting the visible dashboard preserves hidden board edits", () => {
  const d = useDashboard();
  const hidden = d.boards.value.find((board) => board.id === "income");
  if (!hidden?.widgets[0]) throw new Error("Expected hidden widgets");
  hidden.widgets[0].name = "残したいウィジェット";
  const before = editSignature(
    d.boards.value.filter((board) => board.id !== "all"),
  );
  d.duplicate(0);
  d.begin();
  d.resetCurrent();
  expect(d.widgets.value.length).toBe(5);
  expect(
    editSignature(d.boards.value.filter((board) => board.id !== "all")),
  ).toBe(before);
  d.finish(true);
  expect(d.widgets.value.length).toBe(6);
  expect(
    editSignature(d.boards.value.filter((board) => board.id !== "all")),
  ).toBe(before);
});
