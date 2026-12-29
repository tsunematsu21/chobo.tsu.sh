import { computed, type Ref, ref, shallowRef, watch } from "vue";
import {
  classifyImports,
  defaultSelection,
  type Journal,
  joinJournals,
  joinWarnings,
  readJournal,
  replaceJournal,
} from "../utils/journals";
import type { Transaction } from "../utils/ledger";

export function useJournalFiles(
  loaded: Readonly<Ref<boolean>>,
  display: (rows: Transaction[], name: string, joined?: boolean) => void,
  onEmpty: () => void,
) {
  const journals = shallowRef<Journal[]>([]);
  const loading = ref(false);
  const fileMenuOpen = ref(false);
  let loadVersion = 0;
  const active = ref<number[]>([]);
  const chosen = ref<number[]>([]);
  const selectedJournals = computed(() =>
    journals.value.filter((j) => chosen.value.includes(j.id)),
  );
  const notices = computed(() => joinWarnings(selectedJournals.value));
  const canJoin = computed(
    () => !loading.value && (!notices.value.length || confirmed.value),
  );
  watch(fileMenuOpen, () => {
    confirmed.value = false;
  });
  const confirmed = ref(false);
  const warning = ref("");
  let nextId = 1;
  watch(
    chosen,
    () => {
      confirmed.value = false;
      warning.value = "";
    },
    { flush: "sync" },
  );
  function single(j: Journal) {
    active.value = [j.id];
    chosen.value = [j.id];
    display(j.rows, j.name);
    warning.value = "";
    confirmed.value = false;
    fileMenuOpen.value = false;
  }
  function showJoined(selected: Journal[]) {
    const data = joinJournals(selected);
    active.value = selected.map((j) => j.id);
    display(data, `${selected.length} ファイルを連結`, true);
  }
  function combine() {
    if (!canJoin.value) return;
    try {
      showJoined(selectedJournals.value);
      fileMenuOpen.value = false;
      confirmed.value = false;
      warning.value = "";
      return true;
    } catch (e) {
      warning.value = e instanceof Error ? e.message : "連結できません。";
    }
  }
  function displaySelection(selection: Journal[], keepCurrent: boolean) {
    const first = selection[0];
    if (!first) return;
    if (selection.length === 1) {
      single(first);
      return true;
    }
    chosen.value = selection.map((j) => j.id);
    confirmed.value = false;
    if (combine()) return true;
    if (!keepCurrent) {
      active.value = [first.id];
      display(first.rows, first.name);
    }
    fileMenuOpen.value = true;
    return false;
  }
  function removeJournal(id: number) {
    journals.value = journals.value.filter((j) => j.id !== id);
    chosen.value = chosen.value.filter((key) => key !== id);
    if (!active.value.includes(id)) return;
    const remaining = defaultSelection(journals.value, active.value, []);
    if (remaining.length) {
      displaySelection(remaining, false);
      return;
    }
    const fallback = journals.value.find((j) => j.rows.length);
    if (fallback) single(fallback);
    else {
      const errors = journals.value;
      resetJournals();
      onEmpty();
      journals.value = errors;
    }
  }
  const conflicts = shallowRef<Journal[]>([]);
  // Keep all additions from this batch checked, even if a warning has
  // deferred the join. Earlier manual choices must not expand the batch.
  let batchSelection: number[] = [];
  const skipped = ref(0);
  const incoming = computed(() => conflicts.value[0]);
  const matches = computed(() =>
    journals.value.filter(
      (j) => j.rows.length && j.name === incoming.value?.name,
    ),
  );
  const target = ref<number>();
  const replacementError = ref("");
  const approved = ref(false);
  const targetId = computed(() =>
    matches.value.length === 1 ? matches.value[0]?.id : target.value,
  );
  const replacementSelection = computed(() => {
    const id = targetId.value;
    if (!incoming.value || id === undefined || !active.value.includes(id))
      return [];
    return replaceJournal(journals.value, id, incoming.value).filter((j) =>
      active.value.includes(j.id),
    );
  });
  const replacementWarnings = computed(() =>
    joinWarnings(replacementSelection.value),
  );
  watch(target, () => {
    replacementError.value = "";
    approved.value = false;
  });
  function resolveConflict(action: "replace" | "add" | "cancel") {
    const file = incoming.value;
    if (!file) return;
    if (action === "replace") {
      const id = targetId.value;
      if (
        id === undefined ||
        (replacementWarnings.value.length && !approved.value)
      )
        return;
      try {
        const next = replaceJournal(journals.value, id, file);
        const selected = replacementSelection.value;
        // Validate the prospective total before committing any change.
        if (selected.length > 1) showJoined(selected);
        else if (selected.length) display(file.rows, file.name);
        journals.value = next;
        warning.value = "";
        confirmed.value = false;
      } catch (e) {
        replacementError.value =
          e instanceof Error ? e.message : "置き換えられません。";
        return;
      }
    } else if (action === "add") {
      const selection = defaultSelection(journals.value, batchSelection, [
        file,
      ]);
      journals.value = [...journals.value, file];
      displaySelection(selection, true);
      batchSelection = chosen.value;
    }
    conflicts.value = conflicts.value.slice(1);
    approved.value = false;
    target.value = undefined;
    replacementError.value = "";
    fileMenuOpen.value = !conflicts.value.length;
  }
  async function loadFiles(files: File[], changing: boolean) {
    if (!files.length || loading.value) return;
    const version = ++loadVersion;
    const previous = journals.value;
    const batch: Journal[] = files.map((file) => ({
      name: file.name,
      id: nextId++,
      rows: [],
    }));
    loading.value = true;
    skipped.value = 0;

    warning.value = "";
    confirmed.value = false;
    journals.value = [...previous, ...batch];
    for (const [index, file] of files.entries()) {
      const pending = batch[index];
      if (!pending) continue;
      const result = await readJournal(file, pending.id);
      if (version !== loadVersion) return;
      batch[index] = result;
      journals.value = [...previous, ...batch];
    }
    loading.value = false;
    const result = classifyImports(previous, batch);
    const { accepted } = result;
    journals.value = [...previous, ...accepted];
    skipped.value = result.skipped;
    batchSelection = active.value;
    if (accepted.some((j) => j.rows.length)) {
      const change = changing && !result.keepPrevious;
      const selection = defaultSelection(
        previous,
        active.value,
        accepted,
        change,
      );
      const displayed = displaySelection(selection, active.value.length > 0);
      batchSelection = chosen.value;
      if (change && displayed) journals.value = accepted;
    }
    conflicts.value = result.conflicts;
    if (conflicts.value.length) fileMenuOpen.value = false;
    else if (loaded.value && (result.skipped || accepted.some((j) => j.error)))
      fileMenuOpen.value = true;
  }

  function resetJournals() {
    conflicts.value = [];
    skipped.value = 0;
    journals.value = [];
    active.value = [];
    chosen.value = [];
    loadVersion += 1;
    loading.value = false;
    batchSelection = [];
  }
  return {
    loading,
    fileMenuOpen,
    journals,
    active,
    chosen,
    notices,
    canJoin,
    confirmed,
    warning,
    single,
    combine,
    removeJournal,
    conflicts,
    skipped,
    incoming,
    matches,
    target,
    targetId,
    replacementWarnings,
    replacementError,
    approved,
    resolveConflict,
    loadFiles,
    resetJournals,
  };
}
