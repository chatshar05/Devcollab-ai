const test = require("node:test");
const assert = require("node:assert/strict");

const { chunkCode } = require("../src/services/codeChunker");

test("creates chunks with the expected line ranges", () => {
  const content = Array.from({ length: 100 }, (_, i) => `line ${i + 1}`).join("\n");
  const chunks = chunkCode(content);

  assert.equal(chunks.length, 2);
  assert.equal(chunks[0].startLine, 1);
  assert.equal(chunks[0].endLine, 80);
  assert.equal(chunks[1].startLine, 71);
  assert.equal(chunks[1].endLine, 100);
});

test("preserves overlap between consecutive chunks", () => {
  const content = Array.from({ length: 100 }, (_, i) => `line ${i + 1}`).join("\n");
  const chunks = chunkCode(content);

  assert.ok(chunks[0].content.includes("line 71"));
  assert.ok(chunks[1].content.includes("line 71"));
  assert.ok(chunks[1].content.includes("line 80"));
});

test("handles empty content", () => {
  assert.deepEqual(chunkCode(""), []);
});

test("handles content smaller than one chunk", () => {
  const chunks = chunkCode("const answer = 42;");

  assert.equal(chunks.length, 1);
  assert.equal(chunks[0].startLine, 1);
  assert.equal(chunks[0].endLine, 1);
});
