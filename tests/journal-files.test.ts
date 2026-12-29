import { expect, it, vi } from "vitest";
import { ref } from "vue";
import { useJournalFiles } from "../app/composables/useJournalFiles";
import fixture from "./fixtures/hledger-synthetic.json";

function journal(name: string, description = name) {
  const rows = fixture.map((row) => ({ ...row, tdescription: description }));
  return new File([JSON.stringify(rows)], name);
}

function setup() {
  const loaded = ref(false);
  const display = vi.fn(() => {
    loaded.value = true;
  });
  const onEmpty = vi.fn(() => {
    loaded.value = false;
  });
  const files = useJournalFiles(loaded, display, onEmpty);
  return { files, display, onEmpty };
}

it("discards a pending read after reset even if another import starts", async () => {
  const { files, display } = setup();
  const stale = files.loadFiles([journal("old.json")], false);
  expect(files.loading.value).toBe(true);
  files.resetJournals();
  expect(files.loading.value).toBe(false);
  await Promise.all([stale, files.loadFiles([journal("new.json")], false)]);
  expect(files.journals.value.map((j) => j.name)).toEqual(["new.json"]);
  expect(display).toHaveBeenCalledTimes(1);
  expect(display).toHaveBeenCalledWith(expect.any(Array), "new.json");
});

it("keeps the displayed selection until overlap and replacement are confirmed separately", async () => {
  const { files, display } = setup();
  await files.loadFiles([journal("a.json"), journal("b.json")], false);
  expect(files.active.value).toEqual([1]);
  expect(files.chosen.value).toEqual([1, 2]);
  files.combine();
  expect(display).toHaveBeenCalledTimes(1);
  files.confirmed.value = true;
  files.combine();
  expect(files.active.value).toEqual([1, 2]);
  expect(display).toHaveBeenLastCalledWith(
    expect.any(Array),
    "2 ファイルを連結",
    true,
  );

  await files.loadFiles([journal("a.json", "updated")], false);
  const incoming = files.incoming.value;
  expect(incoming?.id).toBe(3);
  files.resolveConflict("replace");
  expect(files.incoming.value).toBe(incoming);
  expect(display).toHaveBeenCalledTimes(2);
  files.approved.value = true;
  files.resolveConflict("replace");
  expect(files.incoming.value).toBeUndefined();
  expect(files.journals.value[0]?.rows).toBe(incoming?.rows);
  expect(files.active.value).toEqual([1, 2]);
  expect(display).toHaveBeenCalledTimes(3);
});

it("retains import errors when removing the last readable journal", async () => {
  const { files, onEmpty } = setup();
  await files.loadFiles(
    [journal("a.json"), new File(["{"], "bad.json")],
    false,
  );
  files.removeJournal(1);
  expect(onEmpty).toHaveBeenCalledOnce();
  expect(files.active.value).toEqual([]);
  expect(files.journals.value).toMatchObject([
    { name: "bad.json", error: expect.any(String) },
  ]);
});
