import { reactive } from "vue";

const key = "chobo.account-labels";
export const aliases = reactive({
  enabled: true,
  saved: false,
  names: new Map<string, string>(),
  error: "",
});

export function restoreAliases() {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return;
    const data = JSON.parse(raw);
    if (
      data?.version !== 1 ||
      typeof data.enabled !== "boolean" ||
      !Array.isArray(data.names) ||
      !data.names.every(
        (pair: unknown) =>
          Array.isArray(pair) &&
          pair.length === 2 &&
          pair.every((value) => typeof value === "string" && value.trim()),
      )
    ) {
      throw new Error();
    }
    aliases.names = new Map(data.names);
    aliases.enabled = data.enabled;
    aliases.saved = true;
    aliases.error = "";
  } catch {
    aliases.error =
      "保存設定を読み込めません。「すべてリセット」で保存値の削除を試してください。";
  }
}

export function persistAliases(save = aliases.saved) {
  if (!save && !aliases.saved && !aliases.error) return;
  try {
    if (save)
      localStorage.setItem(
        key,
        JSON.stringify({
          version: 1,
          enabled: aliases.enabled,
          names: [...aliases.names],
        }),
      );
    else localStorage.removeItem(key);
    aliases.saved = save;
    aliases.error = "";
  } catch {
    aliases.error = save
      ? "保存できません。変更は再読み込みまで有効です。"
      : "保存値を削除できません。ブラウザのサイト設定をご確認ください。";
  }
}

export function resetAliases() {
  aliases.names.clear();
  aliases.enabled = true;
  persistAliases(false);
}
