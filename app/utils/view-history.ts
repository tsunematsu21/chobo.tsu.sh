/** Browser history contains only an opaque, session-scoped key. Application
 * snapshots (including ledger-derived filters) never enter URL/history storage. */
export function createViewHistory<T>(
  capture: () => T,
  restore: (snapshot: T | undefined) => void,
) {
  const entries = new Map<string, { snapshot: T; parent?: string }>();
  let key = "";
  let session = "";
  let serial = 0;
  let previousRestoration: ScrollRestoration = "auto";
  const keyFor = () => session + ":" + ++serial;
  function save() {
    const entry = entries.get(key);
    if (entry) entry.snapshot = capture();
  }
  function reset() {
    entries.clear();
    session = crypto.randomUUID();
    serial = 0;
    key = keyFor();
    entries.set(key, { snapshot: capture() });
    history.replaceState({ ...history.state, choboView: key }, "");
  }
  function push() {
    const parent = key;
    key = keyFor();
    entries.set(key, { snapshot: capture(), parent });
    history.pushState({ ...history.state, choboView: key }, "");
  }
  function pop(event: PopStateEvent) {
    save();
    const next = event.state?.choboView;
    const entry = typeof next === "string" ? entries.get(next) : undefined;
    if (!entry) {
      // A previous ledger session or reload must not resurrect sensitive data.
      restore(undefined);
      reset();
      return;
    }
    key = next;
    restore(entry.snapshot);
  }
  function back() {
    const parent = entries.get(key)?.parent;
    if (!parent || !entries.has(parent)) return false;
    history.back();
    return true;
  }
  function start() {
    previousRestoration = history.scrollRestoration;
    history.scrollRestoration = "manual";
    reset();
    window.addEventListener("popstate", pop);
  }
  function stop() {
    window.removeEventListener("popstate", pop);
    history.scrollRestoration = previousRestoration;
    entries.clear();
  }
  return { start, stop, reset, save, push, back };
}
