<script setup lang="ts">
import { formatYen } from "../utils/ledger";

const props = defineProps<{ value: number; signed?: boolean }>();
function label(amount: number) {
  return (
    (props.signed && Math.round(amount) > 0 ? "+" : "") + formatYen(amount)
  );
}
const displayed = ref(props.value);
let frame: number | undefined;
let motion: MediaQueryList | undefined;

function cancel() {
  if (frame !== undefined) cancelAnimationFrame(frame);
  frame = undefined;
}
function snap() {
  cancel();
  displayed.value = props.value;
}
function motionChanged(event: MediaQueryListEvent) {
  if (event.matches) snap();
}
onMounted(() => {
  motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  motion.addEventListener("change", motionChanged);
});
onBeforeUnmount(() => {
  cancel();
  motion?.removeEventListener("change", motionChanged);
});
watch(
  () => props.value,
  (target) => {
    cancel();
    if (!motion || motion.matches || target === displayed.value) {
      displayed.value = target;
      return;
    }
    const start = displayed.value;
    const t0 = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - t0) / 240);
      const eased = 1 - (1 - progress) ** 3;
      displayed.value =
        progress === 1 ? target : start + (target - start) * eased;
      frame = progress < 1 ? requestAnimationFrame(tick) : undefined;
    };
    frame = requestAnimationFrame(tick);
  },
);
</script>

<template>
  <span>
    <span class="sr-only">{{ label(value) }}</span
    ><span aria-hidden="true">{{ label(displayed) }}</span>
  </span>
</template>
