import { describe, expect, it } from "vitest";
import {
  placeWidget,
  vacantSlots,
  widgetLayout,
} from "../app/utils/widget-grid";

describe("dashboard grid", () => {
  it("keeps deliberately empty middle columns", () => {
    const layout = placeWidget(
      [
        { id: 1, width: 1 },
        { id: 2, width: 1 },
      ],
      2,
      2,
    );
    expect(layout).toEqual([
      { id: 1, width: 1, slot: 0 },
      { id: 2, width: 1, slot: 2 },
    ]);
    expect(widgetLayout(layout)).toEqual(layout);
    expect(vacantSlots(layout)).toContain(1);
  });
  it("moves occupied cells without overlaps", () => {
    const layout = placeWidget(
      [
        { id: 1, width: 1, slot: 0 },
        { id: 2, width: 1, slot: 1 },
      ],
      1,
      1,
    );
    expect(layout).toEqual([
      { id: 2, width: 1, slot: 0 },
      { id: 1, width: 1, slot: 1 },
    ]);
  });
  it("resizes within a row and relocates collisions", () => {
    const layout = placeWidget(
      [
        { id: 1, width: 1, slot: 0 },
        { id: 2, width: 1, slot: 1 },
        { id: 3, width: 1, slot: 5 },
      ],
      1,
      0,
      2,
    );
    expect(layout).toEqual([
      { id: 1, width: 2, slot: 0 },
      { id: 2, width: 1, slot: 2 },
      { id: 3, width: 1, slot: 5 },
    ]);
    expect(
      placeWidget(layout, 3, 5, 3).find((item) => item.id === 3)?.slot,
    ).toBe(3);
  });
  it("appends new widgets after deliberate gaps", () => {
    expect(
      widgetLayout([
        { id: 1, width: 1, slot: 0 },
        { id: 2, width: 1, slot: 2 },
        { id: 3, width: 2 },
      ]).map((item) => item.slot),
    ).toEqual([0, 2, 3]);
  });
});

it("retains custom positions on save and rolls them back on cancel", async () => {
  const { useDashboard } = await import("../app/composables/useDashboard");
  const { preset } = await import("../app/utils/explore");
  const d = useDashboard();
  const id = d.widgets.value[0]?.id;
  d.begin();
  d.place(0, 8);
  expect(d.widgets.value.find((item) => item.id === id)?.slot).toBe(8);
  d.finish(false);
  d.editingId.value = id;
  d.save(preset("expense"));
  expect(d.widgets.value.find((item) => item.id === id)?.slot).toBe(8);
  d.begin();
  const index = d.widgets.value.findIndex((item) => item.id === id);
  d.place(index, 1);
  d.finish(true);
  expect(d.widgets.value.find((item) => item.id === id)?.slot).toBe(8);
});
