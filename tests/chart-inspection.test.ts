import { describe, expect, it } from "vitest";
import { useChartInspection } from "../app/composables/useChartInspection";

const pointer = (pointerType: string) => ({ pointerType }) as PointerEvent;

describe("chart inspection", () => {
  it("previews another mark without replacing the pinned selection", () => {
    const inspection = useChartInspection();
    inspection.toggle("2026-01:net");
    inspection.preview("2026-02:positive", pointer("mouse"));
    expect(inspection.active.value).toBe("2026-02:positive");
    expect(inspection.selected.value).toBe("2026-01:net");
    inspection.leave("2026-02:positive");
    expect(inspection.active.value).toBe("2026-01:net");
    inspection.toggle("2026-01:net");
    expect(inspection.selected.value).toBeUndefined();
  });

  it("uses focus and touch without persistent accidental previews", () => {
    const inspection = useChartInspection();
    inspection.preview("asset", pointer("touch"));
    expect(inspection.active.value).toBeUndefined();
    inspection.focus("debt");
    expect(inspection.active.value).toBe("debt");
    inspection.toggle("debt");
    inspection.blur("debt");
    expect(inspection.active.value).toBe("debt");
    inspection.clear();
    expect(inspection.active.value).toBeUndefined();
    expect(inspection.selected.value).toBeUndefined();
  });
});
