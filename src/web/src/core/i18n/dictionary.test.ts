import assert from "node:assert/strict";
import { test } from "node:test";
import { dictionaries, en, resolveLanguage, zh } from "./dictionary.ts";

type Node = Record<string, unknown>;

const leaves = (value: Node, path = ""): Map<string, unknown> => {
  const found = new Map<string, unknown>();
  for (const [key, entry] of Object.entries(value)) {
    const next = path ? `${path}.${key}` : key;
    if (entry && typeof entry === "object") {
      for (const [childKey, childValue] of leaves(entry as Node, next)) found.set(childKey, childValue);
    } else {
      found.set(next, entry);
    }
  }
  return found;
};

test("zh mirrors every en key", () => {
  const enLeaves = leaves(en as unknown as Node);
  const zhLeaves = leaves(zh as unknown as Node);
  const missing = [...enLeaves.keys()].filter((key) => !zhLeaves.has(key));
  const extra = [...zhLeaves.keys()].filter((key) => !enLeaves.has(key));
  assert.deepEqual(missing, [], `zh is missing: ${missing.join(", ")}`);
  assert.deepEqual(extra, [], `zh has keys en does not: ${extra.join(", ")}`);
});

test("both languages agree on value kinds", () => {
  const enLeaves = leaves(en as unknown as Node);
  for (const [key, zhValue] of leaves(zh as unknown as Node)) {
    const enValue = enLeaves.get(key);
    if (typeof enValue === "string") assert.equal(typeof zhValue, "string", `${key} should be a string`);
    else assert.equal(typeof zhValue, "function", `${key} should be a function`);
  }
});

test("no translation is empty", () => {
  for (const [language, table] of Object.entries(dictionaries)) {
    for (const [key, value] of leaves(table as unknown as Node)) {
      if (typeof value === "string") assert.notEqual(value.trim(), "", `${language}.${key} is empty`);
    }
  }
});

test("system preference follows the browser locale", () => {
  assert.equal(resolveLanguage("system", "zh-CN"), "zh");
  assert.equal(resolveLanguage("system", "zh-Hant-TW"), "zh");
  assert.equal(resolveLanguage("system", "en-US"), "en");
  assert.equal(resolveLanguage("system", "de"), "en");
  assert.equal(resolveLanguage("en", "zh-CN"), "en");
  assert.equal(resolveLanguage("zh", "en-US"), "zh");
});
