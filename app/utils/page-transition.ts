import { nextTick } from "vue";

type TransitionHandle = {
  ready: Promise<unknown>;
  finished: Promise<unknown>;
  skipTransition: () => void;
};

type StartTransition = (update: () => Promise<void>) => TransitionHandle;

/** Every navigation updates the DOM exactly once, even if a snapshot fails. */
export function createPageTransitionRunner(
  canAnimate: () => boolean,
  start: StartTransition,
  flush: () => Promise<unknown>,
) {
  let active: { apply: () => void; handle: TransitionHandle } | undefined;
  return (update: () => void) => {
    if (active) {
      // Fast repeat taps must not queue stale page snapshots or lose actions.
      active.apply();
      active.handle.skipTransition();
      update();
      return;
    }
    if (!canAnimate()) {
      update();
      return;
    }
    let applied = false;
    const apply = () => {
      if (applied) return;
      applied = true;
      update();
    };
    try {
      const handle = start(async () => {
        apply();
        await flush();
      });
      active = { apply, handle };
      // A skipped or unsupported capture must not produce unhandled rejections.
      void handle.ready.catch(() => {});
      const done = () => {
        if (active?.handle === handle) active = undefined;
      };
      void handle.finished.then(done, done);
    } catch {
      apply();
    }
  };
}

export const transitionPage = createPageTransitionRunner(
  () =>
    typeof document !== "undefined" &&
    typeof document.startViewTransition === "function" &&
    document.visibilityState === "visible" &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  (update) => document.startViewTransition(update),
  () => nextTick(),
);
