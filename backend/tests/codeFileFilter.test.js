const test = require("node:test");
const assert = require("node:assert/strict");

const {
  shouldIndexFile,
  containsSensitiveContent,
  detectLanguage,
} = require("../src/services/codeFileFilter");

test("allows supported source files", () => {
  assert.equal(shouldIndexFile("src/index.js", 100), true);
  assert.equal(shouldIndexFile("src/main.py", 100), true);
  assert.equal(shouldIndexFile("prisma/schema.prisma", 100), true);
});

test("rejects environment files and dependency directories", () => {
  assert.equal(shouldIndexFile(".env", 100), false);
  assert.equal(shouldIndexFile(".env.example", 100), false);
  assert.equal(shouldIndexFile("backend/.env.production", 100), false);
  assert.equal(shouldIndexFile("node_modules/package/index.js", 100), false);
});

test("rejects unsupported and oversized files", () => {
  assert.equal(shouldIndexFile("image.png", 100), false);
  assert.equal(shouldIndexFile("src/index.js", 200 * 1024), false);
});

test("detects common sensitive content", () => {
  assert.equal(
    containsSensitiveContent("-----BEGIN RSA PRIVATE KEY-----"),
    true
  );
  assert.equal(
    containsSensitiveContent("token = ghp_ABCDEFGHIJKLMNOPQRSTUVWXYZ123456"),
    true
  );
  assert.equal(
    containsSensitiveContent("AWS key: AKIAIOSFODNN7EXAMPLE"),
    true
  );
  assert.equal(containsSensitiveContent("const greeting = 'hello';"), false);
});

test("detects programming languages", () => {
  assert.equal(detectLanguage("app.ts"), "typescript");
  assert.equal(detectLanguage("main.py"), "python");
  assert.equal(detectLanguage("schema.prisma"), "prisma");
});
