const BLOCKED_DIRECTORIES = new Set([
  ".git", "node_modules", "dist", "build", "coverage",
  ".next", ".venv", "venv", "vendor", "__pycache__"
]);

const BLOCKED_NAMES = new Set([
  ".npmrc", ".netrc", ".pypirc", "id_rsa", "id_ed25519",
  ".htpasswd", "credentials", "secrets", "secrets.json",
  "service-account.json", "firebase-adminsdk.json"
]);

const BLOCKED_CONFIG_DIRECTORIES = new Set([
  ".aws", ".ssh", ".azure", ".gcloud"
]);

const BLOCKED_EXTENSIONS = [
  ".pem", ".key", ".p12", ".pfx", ".crt", ".cer",
  ".sqlite", ".db", ".zip", ".gz", ".png", ".jpg",
  ".jpeg", ".gif", ".webp", ".pdf"
];

function isSafeRepositoryPath(filePath) {
  if (typeof filePath !== "string" || !filePath || filePath.length > 500) {
    return false;
  }

  if (
    filePath.startsWith("/") ||
    filePath.includes("\\") ||
    filePath.includes("\0") ||
    /[\x00-\x1f\x7f]/.test(filePath)
  ) {
    return false;
  }

  const parts = filePath.split("/");
  if (parts.some(part => !part || part === "." || part === "..")) {
    return false;
  }

  const lowerParts = parts.map(part => part.toLowerCase());
  const filename = lowerParts[lowerParts.length - 1];

  if (lowerParts.some(part =>
    BLOCKED_DIRECTORIES.has(part) ||
    BLOCKED_CONFIG_DIRECTORIES.has(part)
  )) return false;

  if (
    filename.startsWith(".env") ||
    filename.endsWith(".env") ||
    BLOCKED_NAMES.has(filename)
  ) return false;

  if (/secret|credential|private[_-]?key|id_rsa|id_ed25519|service-account|firebase-adminsdk/i.test(filename)) {
    return false;
  }

  if (BLOCKED_EXTENSIONS.some(ext => filename.endsWith(ext))) return false;
  if (filename.endsWith(".tfstate")) return false;

  return true;
}

function containsLikelySecret(content) {
  if (typeof content !== "string") return false;

  const patterns = [
    /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
    /gh[pousr]_[A-Za-z0-9]{30,}/,
    /github_pat_[A-Za-z0-9_]{30,}/,
    /AKIA[0-9A-Z]{16}/,
    /AIza[0-9A-Za-z_-]{30,}/,
    /-----BEGIN PGP PRIVATE KEY BLOCK-----/
  ];

  return patterns.some(pattern => pattern.test(content));
}

module.exports = { isSafeRepositoryPath, containsLikelySecret };
