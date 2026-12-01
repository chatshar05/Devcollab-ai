const path = require("path");

const ALLOWED_EXTENSIONS = new Set([
  ".js", ".jsx", ".ts", ".tsx",
  ".py", ".java", ".cpp", ".c", ".h",
  ".cs", ".go", ".rs", ".php",
  ".rb", ".swift", ".kt", ".scala",
  ".html", ".css", ".scss",
  ".json", ".yaml", ".yml",
  ".md", ".sql", ".sh",
  ".prisma", ".xml", ".vue", ".svelte",
]);

const IGNORED_DIRECTORIES = new Set([
  "node_modules", ".git", "dist", "build",
  "coverage", ".next", ".nuxt", "vendor",
  "__pycache__", ".venv", "venv",
  "target", "out", ".idea",
]);

const IGNORED_FILES = new Set([
  "package-lock.json", "yarn.lock",
  "pnpm-lock.yaml", "bun.lockb",
  "composer.lock", "poetry.lock",
]);

function shouldIndexFile(filePath, size = 0) {
  if (!filePath || size > 100 * 1024) return false;

  const normalized = filePath.replace(/\\/g, "/");
  const parts = normalized.split("/");
  const filename = parts[parts.length - 1];
  const lowerName = filename.toLowerCase();

  if (parts.some((part) =>
    IGNORED_DIRECTORIES.has(part.toLowerCase())
  )) return false;

  // Never index .env files, including .env.example.
  if (lowerName.startsWith(".env")) return false;

  if (IGNORED_FILES.has(lowerName)) return false;

  if (/(\.pem|\.key|\.p12|\.pfx|\.crt|\.cer)$/i.test(filename)) {
    return false;
  }

  if (/secret|credential|private_key/i.test(filename)) {
    return false;
  }

  return ALLOWED_EXTENSIONS.has(
    path.extname(filename).toLowerCase()
  );
}

function containsSensitiveContent(content) {
  const patterns = [
    /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
    /\bgh[pousr]_[A-Za-z0-9_]{20,}\b/,
    /\bAKIA[0-9A-Z]{16}\b/,
    /\bAIza[0-9A-Za-z_-]{30,}\b/,
  ];

  return patterns.some((pattern) => pattern.test(content));
}

function detectLanguage(filePath) {
  const extension = path.extname(filePath).toLowerCase();

  const languages = {
    ".js": "javascript",
    ".jsx": "javascript",
    ".ts": "typescript",
    ".tsx": "typescript",
    ".py": "python",
    ".java": "java",
    ".cpp": "cpp",
    ".c": "c",
    ".cs": "csharp",
    ".go": "go",
    ".rs": "rust",
    ".php": "php",
    ".rb": "ruby",
    ".html": "html",
    ".css": "css",
    ".scss": "scss",
    ".json": "json",
    ".yaml": "yaml",
    ".yml": "yaml",
    ".md": "markdown",
    ".sql": "sql",
    ".sh": "shell",
    ".prisma": "prisma",
  };

  return languages[extension] || "text";
}

module.exports = {
  shouldIndexFile,
  containsSensitiveContent,
  detectLanguage,
};