const test = require("node:test");
const assert = require("node:assert/strict");
const { isSafeRepositoryPath, containsLikelySecret } = require("../src/utils/repositoryPathSafety");

test("allows normal source files", () => {
  for (const file of [
    "src/index.js",
    "backend/controllers/authController.js",
    "README.md",
    "package.json",
    "src/components/App.jsx"
  ]) {
    assert.equal(isSafeRepositoryPath(file), true, file);
  }
});

test("blocks environment and credential files", () => {
  for (const file of [
    ".env",
    ".env.example",
    "config/.env.production",
    ".npmrc",
    "credentials.json",
    "secrets.json",
    "private_key.pem",
    "id_rsa"
  ]) {
    assert.equal(isSafeRepositoryPath(file), false, file);
  }
});

test("blocks sensitive directories and binary files", () => {
  for (const file of [
    "node_modules/package/index.js",
    ".git/config",
    "dist/app.js",
    "uploads/document.pdf",
    "assets/logo.png",
    "certs/server.crt"
  ]) {
    assert.equal(isSafeRepositoryPath(file), false, file);
  }
});

test("blocks traversal and malformed paths", () => {
  for (const file of [
    "../secret.txt",
    "src/../../secret.txt",
    "/etc/passwd",
    "src\\\\secret.txt",
    "src//index.js",
    "",
    null,
    "src/\0secret"
  ]) {
    assert.equal(isSafeRepositoryPath(file), false, String(file));
  }
});

test("blocks excessively long paths", () => {
  assert.equal(isSafeRepositoryPath("a".repeat(501)), false);
});


test("blocks additional cloud and environment credential paths", () => {
  for (const file of [
    "config/production.env",
    ".aws/credentials",
    ".ssh/id_rsa",
    "terraform/terraform.tfstate",
    "service-account.json",
    "firebase-adminsdk.json"
  ]) {
    assert.equal(isSafeRepositoryPath(file), false, file);
  }
});

test("detects common exposed credentials in content", () => {
  for (const content of [
    "ghp_abcdefghijklmnopqrstuvwxyz1234567890",
    "github_pat_abcdefghijklmnopqrstuvwxyz1234567890",
    "AWS_KEY=AKIA1234567890ABCDEF",
    "GOOGLE_API_KEY=AIza1234567890abcdefghijklmnopqrstuvwxyz",
    "-----BEGIN PRIVATE KEY-----"
  ]) {
    assert.equal(containsLikelySecret(content), true);
  }
});

test("allows ordinary source content", () => {
  assert.equal(
    containsLikelySecret("const greeting = 'Hello world';"),
    false
  );
});
