export const colorSchemeGroups = [
  {
    label: "和モダンシリーズ",
    options: [
      { id: "ai", label: "藍" },
      { id: "sumi", label: "墨" },
      { id: "forest", label: "深緑" },
    ],
  },
  {
    label: "Developerシリーズ",
    options: [
      { id: "kanagawa", label: "Kanagawa" },
      { id: "tokyo-night", label: "Tokyo Night" },
    ],
  },
] as const;
const options = colorSchemeGroups.flatMap((group) => [...group.options]);
export type Scheme = (typeof options)[number];
const storageKey = "chobo-color-scheme";
export function useColorScheme() {
  const selected = ref<Scheme>(colorSchemeGroups[0].options[0]);

  function applyScheme(scheme: Scheme) {
    selected.value = scheme;
    document.documentElement.dataset.choboScheme = scheme.id;
  }

  onMounted(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      const scheme = options.find(({ id }) => id === saved);
      applyScheme(scheme ?? selected.value);
      // The comparison previously offered a fixed system palette. Use the
      // original default instead, without affecting OS-following display mode.
      if (saved === "system") localStorage.removeItem(storageKey);
    } catch {
      // The picker still works for the current page when storage is unavailable.
    }
  });

  function selectScheme(scheme: Scheme) {
    applyScheme(scheme);
    try {
      localStorage.setItem(storageKey, scheme.id);
    } catch {
      // Storage access can be blocked by browser settings.
    }
  }

  return { selected, selectScheme };
}
