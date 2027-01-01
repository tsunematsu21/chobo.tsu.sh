import { afterEach, describe, expect, it, vi } from "vitest";
import { createViewHistory } from "../app/utils/view-history";

function setup() {
  const target = new EventTarget();
  const stack: Record<string, unknown>[] = [{}];
  let index = 0;
  const history = {
    scrollRestoration: "auto",
    get state() {
      return stack[index];
    },
    replaceState(state: Record<string, unknown>) {
      stack[index] = state;
    },
    pushState(state: Record<string, unknown>) {
      stack.splice(index + 1, stack.length, state);
      index++;
    },
    back() {
      index--;
      pop(stack[index]);
    },
    forward() {
      index++;
      pop(stack[index]);
    },
  };
  function pop(state: unknown) {
    const event = new Event("popstate");
    Object.defineProperty(event, "state", { value: state });
    target.dispatchEvent(event);
  }
  vi.stubGlobal("window", target);
  vi.stubGlobal("history", history);
  let current = "home";
  const restored = vi.fn((snapshot: string | undefined) => {
    current = snapshot ?? "home";
  });
  const views = createViewHistory(() => current, restored);
  views.start();
  return {
    history,
    views,
    restored,
    change(value: string) {
      views.save();
      current = value;
      views.push();
    },
    edit(value: string) {
      current = value;
    },
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("in-memory view navigation", () => {
  it("restores the latest state of each view on back and forward", () => {
    const { views, history, restored, change, edit } = setup();
    edit("home: selected period");
    change("report: confidential filter");
    edit("report: new filter");
    change("transactions: confidential search");
    expect(JSON.stringify(history.state)).not.toContain("confidential");
    expect(views.back()).toBe(true);
    expect(restored).toHaveBeenLastCalledWith("report: new filter");
    expect(views.back()).toBe(true);
    expect(restored).toHaveBeenLastCalledWith("home: selected period");
    expect(views.back()).toBe(false);
    history.forward();
    expect(restored).toHaveBeenLastCalledWith("report: new filter");
    history.forward();
    expect(restored).toHaveBeenLastCalledWith(
      "transactions: confidential search",
    );
    views.stop();
    expect(history.scrollRestoration).toBe("auto");
  });

  it("discards prior ledger state after resetting", () => {
    const { views, history, change, edit, restored } = setup();
    change("old ledger");
    edit("new ledger home");
    views.reset();
    expect(views.back()).toBe(false);
    history.back();
    expect(restored).toHaveBeenLastCalledWith(undefined);
    expect(views.back()).toBe(false);
    views.stop();
  });
});
