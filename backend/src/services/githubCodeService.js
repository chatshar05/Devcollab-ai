const {
  shouldIndexFile,
  containsSensitiveContent,
} = require("./codeFileFilter");

const GITHUB_API = "https://api.github.com";
const MAX_FILES = 500;
const CONCURRENCY = 5;

async function githubRequest(url, token) {
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });

  if (!response.ok) {
    const error = new Error(
      `GitHub API request failed: ${response.status}`
    );
    error.status = response.status;
    throw error;
  }

  return response.json();
}

async function fetchRepositoryFiles(token, fullName) {
  if (!token || !fullName) {
    throw new Error("GitHub token and repository name are required");
  }

  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(fullName)) {
    throw new Error("Invalid GitHub repository name");
  }

  const repository = await githubRequest(
    `${GITHUB_API}/repos/${fullName}`,
    token
  );

  const branch = encodeURIComponent(repository.default_branch);

  const tree = await githubRequest(
    `${GITHUB_API}/repos/${fullName}/git/trees/${branch}?recursive=1`,
    token
  );

  if (tree.truncated) {
    throw new Error("GitHub returned an incomplete repository tree. Indexing cancelled.");
  }

  const candidateFiles = tree.tree.filter(
    (item) =>
      item.type === "blob" &&
      shouldIndexFile(item.path, item.size || 0)
  );

  if (candidateFiles.length > MAX_FILES) {
    throw new Error(
      `Repository contains ${candidateFiles.length} indexable files. Current limit is ${MAX_FILES}. Indexing cancelled to protect existing data.`
    );
  }

  const results = [];
  const failedPaths = [];

  for (let i = 0; i < candidateFiles.length; i += CONCURRENCY) {
    const batch = candidateFiles.slice(i, i + CONCURRENCY);

    const downloaded = await Promise.all(
      batch.map(async (file) => {
        try {
          const blob = await githubRequest(
            `${GITHUB_API}/repos/${fullName}/git/blobs/${file.sha}`,
            token
          );

          if (blob.encoding !== "base64") {
            throw new Error("Unexpected GitHub blob encoding");
          }

          const content = Buffer.from(
            blob.content,
            "base64"
          ).toString("utf8");

          if (containsSensitiveContent(content)) {
            return null;
          }

          return {
            path: file.path,
            size: file.size,
            content,
          };
        } catch (error) {
          failedPaths.push(file.path);
          console.error(
            `Could not download ${file.path}:`,
            error.message
          );
          return null;
        }
      })
    );

    results.push(...downloaded.filter(Boolean));
  }

  if (failedPaths.length > 0) {
    throw new Error(
      `Failed to download ${failedPaths.length} files. Indexing cancelled to protect existing data.`
    );
  }

  return {
    repository: {
      fullName: repository.full_name,
      defaultBranch: repository.default_branch,
    },
    files: results,
    totalFilesFound: candidateFiles.length,
    totalFilesDownloaded: results.length,
    scanComplete: true,
  };
}

module.exports = { fetchRepositoryFiles };