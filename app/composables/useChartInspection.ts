import { computed, ref } from "vue";
export function useChartInspection() {
  const selected = ref<string>();
  const hovered = ref<string>();
  const focused = ref<string>();
  const active = computed(
    () => hovered.value ?? focused.value ?? selected.value,
  );
  function preview(id: string, event: PointerEvent) {
    if (event.pointerType !== "touch") hovered.value = id;
  }
  function leave(id: string) {
    if (hovered.value === id) hovered.value = undefined;
  }
  function focus(id: string) {
    focused.value = id;
  }
  function blur(id: string) {
    if (focused.value === id) focused.value = undefined;
  }
  function toggle(id: string) {
    selected.value = selected.value === id ? undefined : id;
  }
  function clear() {
    selected.value = undefined;
    hovered.value = undefined;
    focused.value = undefined;
  }
  return { selected, active, preview, leave, focus, blur, toggle, clear };
}
