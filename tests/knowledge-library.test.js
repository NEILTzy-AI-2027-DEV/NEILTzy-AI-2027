import test from "node:test";
import assert from "node:assert/strict";
import { searchKnowledgeLibrary, buildKnowledgeLibraryContext, getKnowledgeLibraryStatus } from "../src/core/knowledge-library.js";

test("knowledge library contains substantive notes across multiple domains", () => {
  const status = getKnowledgeLibraryStatus();
  assert.ok(status.noteCount >= 25);
  assert.ok(status.domainCount >= 12);
});

test("retrieval finds relevant notes in Indonesian and English", () => {
  assert.ok(searchKnowledgeLibrary("cara menguji software").some((note) => note.id === "testing"));
  assert.ok(searchKnowledgeLibrary("threat modeling cybersecurity").some((note) => note.id === "threat-model"));
  assert.ok(searchKnowledgeLibrary("statistik dan probabilitas").some((note) => ["statistics","probability"].includes(note.id)));
  assert.ok(searchKnowledgeLibrary("desain antarmuka aksesibilitas").some((note) => note.id === "ux-design"));
});

test("knowledge context is bounded and labels curated notes honestly", () => {
  const context = buildKnowledgeLibraryContext("software testing security", 3);
  assert.match(context, /curated summaries/i);
  assert.ok((context.match(/\n- \[/g) || []).length <= 3);
  assert.equal(buildKnowledgeLibraryContext("qzxv-no-match"), "");
});
