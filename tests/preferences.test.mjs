import test from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { DEFAULT_THEME, resolveTheme, themeBootstrapScript } from "../lib/theme.ts";
import { readPreference, writePreference } from "../providers/preferences-store.ts";

test("theme resolution accepts known themes and defaults for invalid values", () => {
  assert.equal(resolveTheme("redish"), "redish");
  assert.equal(resolveTheme(null), DEFAULT_THEME);
  assert.equal(resolveTheme("toString"), DEFAULT_THEME);
});

test("pre-paint script restores a saved theme and tolerates unavailable storage", () => {
  for (const [saved, expected] of [["greenish", "greenish"], ["unknown", DEFAULT_THEME], [null, DEFAULT_THEME]]) {
    const document = { documentElement: { dataset: {} } };
    runInNewContext(themeBootstrapScript, { document, localStorage: { getItem: () => saved } });
    assert.equal(document.documentElement.dataset.theme, expected);
  }
  const document = { documentElement: { dataset: {} } };
  runInNewContext(themeBootstrapScript, {
    document, localStorage: { getItem() { throw new Error("unavailable"); } },
  });
  assert.equal(document.documentElement.dataset.theme, DEFAULT_THEME);
});

test("preferences remain usable when browser storage is unavailable", () => {
  const original = globalThis.window;
  const target = new EventTarget();
  Object.defineProperty(target, "localStorage", { get() { throw new Error("unavailable"); } });
  globalThis.window = target;
  try {
    assert.equal(readPreference("test-preference", "default"), "default");
    writePreference("test-preference", "saved");
    assert.equal(readPreference("test-preference", "default"), "saved");
  } finally {
    if (original === undefined) delete globalThis.window;
    else globalThis.window = original;
  }
});
