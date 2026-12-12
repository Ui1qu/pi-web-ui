import assert from "node:assert/strict";
import { test } from "node:test";
import { readStoredLanguage, setLanguagePreference, strings } from "./language.ts";

test("first run defaults to Chinese", () => {
  assert.equal(readStoredLanguage(), "zh");
});

test("switching language swaps the active dictionary", () => {
  setLanguagePreference("en");
  assert.equal(strings().common.cancel, "Cancel");
  assert.match(strings().files.download("a.png"), /^Download /);
  setLanguagePreference("zh");
  assert.equal(strings().common.cancel, "取消");
  assert.equal(strings().files.download("a.png"), "下载 a.png");
  setLanguagePreference("system");
  assert.equal(strings().common.cancel, "Cancel");
});
