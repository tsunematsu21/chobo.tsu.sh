import { describe, expect, it, vi } from "vitest";
import { createPageTransitionRunner } from "../app/utils/page-transition";

describe("page transitions as an enhancement", () => {
  it("updates immediately without the API or with reduced motion", () => {
    const update = vi.fn();
    const start = vi.fn();
    createPageTransitionRunner(
      () => false,
      start,
      async () => {},
    )(update);
    expect(update).toHaveBeenCalledOnce();
    expect(start).not.toHaveBeenCalled();
  });
  it("falls back once if capture cannot start", () => {
    const update = vi.fn();
    createPageTransitionRunner(
      () => true,
      () => {
        throw new Error("unsupported");
      },
      async () => {},
    )(update);
    expect(update).toHaveBeenCalledOnce();
  });
  it("flushes the DOM before the transition snapshots the next page", async () => {
    const update = vi.fn();
    const flush = vi.fn(async () => {});
    let capture: (() => Promise<void>) | undefined;
    const run = createPageTransitionRunner(
      () => true,
      (cb) => {
        capture = cb;
        return {
          ready: Promise.resolve(),
          finished: new Promise(() => {}),
          skipTransition: vi.fn(),
        };
      },
      flush,
    );
    run(update);
    expect(update).not.toHaveBeenCalled();
    await capture?.();
    expect(update).toHaveBeenCalledOnce();
    expect(flush).toHaveBeenCalledOnce();
  });
  it("preserves rapid navigation order, and skips the old capture", async () => {
    const actions: string[] = [];
    let capture: (() => Promise<void>) | undefined;
    const skipTransition = vi.fn();
    const run = createPageTransitionRunner(
      () => true,
      (cb) => {
        capture = cb;
        return {
          ready: Promise.resolve(),
          finished: new Promise(() => {}),
          skipTransition,
        };
      },
      async () => {},
    );
    run(() => actions.push("first"));
    run(() => actions.push("second"));
    await capture?.();
    expect(actions).toEqual(["first", "second"]);
    expect(skipTransition).toHaveBeenCalledOnce();
  });
});
