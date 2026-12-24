import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [dashboard, chatPage, chatScript] = await Promise.all([
  readFile(new URL("../public/dashboard.js", import.meta.url), "utf8"),
  readFile(new URL("../public/chat.html", import.meta.url), "utf8"),
  readFile(new URL("../public/chat.js", import.meta.url), "utf8")
]);

test("dashboard AI Chat navigation opens the full conversation workspace", () => {
  const show = dashboard.match(/function show\(view\) \{[\s\S]*?\n  \}/)?.[0] || "";
  assert.match(show, /if \(view === "chat"\)/);
  assert.match(show, /window\.location\.assign\("\/chat\.html"\)/);
  assert.match(show, /return;/);
});

test("dedicated chat page loads its existing stylesheet and functional script", () => {
  assert.match(chatPage, /href="\/chat\.css/);
  assert.match(chatPage, /src="\/chat\.js/);
  for (const id of ["chatForm", "promptInput", "engineSelect", "conversationList", "messages"]) {
    assert.match(chatPage, new RegExp('id="' + id + '"'));
  }
});

test("chat sends the selected engine using the backend API contract", () => {
  assert.match(chatScript, /engine:\s*provider/);
  assert.doesNotMatch(chatScript, /preferredProvider:\s*provider/);
});
