import { shallowRef } from "vue";

export function useSeriesVisibility() {
  const hidden = shallowRef<ReadonlySet<string>>(new Set());

  function setVisible(ids: string[], checked: boolean) {
    const next = new Set(hidden.value);
    for (const id of ids) {
      if (checked) next.delete(id);
      else next.add(id);
    }
    hidden.value = next;
  }

  function toggle(id: string, checked: boolean) {
    setVisible([id], checked);
  }

  function resetHidden(ids: string[] = []) {
    hidden.value = new Set(ids);
  }

  return { hidden, toggle, setVisible, resetHidden };
}
