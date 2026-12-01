
const prisma = require("../config/prisma");
const { isSafeRepositoryPath, containsLikelySecret } = require("../utils/repositoryPathSafety");
const { decryptToken } = require("../utils/tokenEncryption");
const { fetchRepositoryFiles } = require("../services/githubCodeService");
const { indexRepositoryFiles } = require("../services/codeIndexingService");

function isValidGitBranchName(branch) {
  return typeof branch === "string" &&
    branch.length > 0 &&
    branch.length <= 120 &&
    /^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(branch) &&
    !branch.includes("..") &&
    !branch.includes("//") &&
    !branch.includes("@{") &&
    !branch.endsWith("/") &&
    !branch.endsWith(".") &&
    !branch.endsWith(".lock");
}

function encodeGitRef(branch) {
  return branch.split("/").map(encodeURIComponent).join("/");
}


// ADD GITHUB REPOSITORY TO PROJECT
const addRepository = async (req, res) => {
  try {
    const { projectId } = req.params;
    const { githubUrl } = req.body;

    if (!githubUrl) {
      return res.status(400).json({
        success: false,
        message: "GitHub repository URL is required",
      });
    }

    let parsedUrl;

    try {
      parsedUrl = new URL(githubUrl);
    } catch {
      return res.status(400).json({
        success: false,
        message: "Invalid GitHub URL",
      });
    }

    if (
      parsedUrl.hostname !== "github.com" ||
      !["http:", "https:"].includes(parsedUrl.protocol)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid GitHub repository URL",
      });
    }

    const parts = parsedUrl.pathname.split("/").filter(Boolean);

    if (parts.length !== 2) {
      return res.status(400).json({
        success: false,
        message:
          "URL must be in the format https://github.com/owner/repository",
      });
    }

    const [owner, repositoryName] = parts;

    const fullName = `${owner}/${repositoryName.replace(/\.git$/, "")}`;
    const cleanGithubUrl = `https://github.com/${fullName}`;

    const membership = await prisma.projectMember.findFirst({
      where: {
        projectId,
        userId: req.userId,
      },
    });

    if (!membership) {
      return res.status(403).json({
        success: false,
        message: "You do not have access to this project",
      });
    }

    const existingRepository = await prisma.repository.findUnique({
      where: { fullName },
    });

    if (existingRepository) {
      return res.status(409).json({
        success: false,
        message: "This GitHub repository is already connected",
      });
    }

    const repository = await prisma.repository.create({
      data: {
        name: repositoryName.replace(/\.git$/, ""),
        fullName,
        githubUrl: cleanGithubUrl,
        projectId,
      },
    });

    return res.status(201).json({
      success: true,
      message: "GitHub repository connected successfully",
      repository,
    });
  } catch (error) {
    console.error("Add repository error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to connect GitHub repository",
    });
  }
};

// GET PROJECT REPOSITORIES
const getRepositories = async (req, res) => {
  try {
    const { projectId } = req.params;

    const membership = await prisma.projectMember.findFirst({
      where: {
        projectId,
        userId: req.userId,
      },
    });

    if (!membership) {
      return res.status(403).json({
        success: false,
        message: "You do not have access to this project",
      });
    }

    const repositories = await prisma.repository.findMany({
      where: { projectId },
      orderBy: { createdAt: "desc" },
    });

    return res.json({
      success: true,
      count: repositories.length,
      repositories,
    });
  } catch (error) {
    console.error("Get repositories error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch repositories",
    });
  }
};

// DELETE CONNECTED REPOSITORY
const deleteRepository = async (req, res) => {
  try {
    const { projectId, repositoryId } = req.params;

    const membership = await prisma.projectMember.findFirst({
      where: {
        projectId,
        userId: req.userId,
      },
    });

    if (!membership) {
      return res.status(403).json({
        success: false,
        message: "You do not have access to this project",
      });
    }

    const repository = await prisma.repository.findFirst({
      where: {
        id: repositoryId,
        projectId,
      },
    });

    if (!repository) {
      return res.status(404).json({
        success: false,
        message: "Repository not found",
      });
    }

    await prisma.repository.delete({
      where: { id: repositoryId },
    });

    return res.json({
      success: true,
      message: "Repository disconnected successfully",
    });
  } catch (error) {
    console.error("Delete repository error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to disconnect repository",
    });
  }
};

// INDEX GITHUB REPOSITORY FOR RAG
const indexRepository = async (req, res) => {
  try {
    const { projectId, repositoryId } = req.params;

    // Verify project membership.
    const membership = await prisma.projectMember.findFirst({
      where: {
        projectId,
        userId: req.userId,
      },
    });

    if (!membership) {
      return res.status(403).json({
        success: false,
        message: "You do not have access to this project",
      });
    }

    // Verify repository belongs to this project.
    const repository = await prisma.repository.findFirst({
      where: {
        id: repositoryId,
        projectId,
      },
    });

    if (!repository) {
      return res.status(404).json({
        success: false,
        message: "Repository not found",
      });
    }

    // Retrieve authenticated user's GitHub token.
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: {
        githubAccessTokenEncrypted: true,
      },
    });

    if (!user?.githubAccessTokenEncrypted) {
      return res.status(400).json({
        success: false,
        message: "Please connect your GitHub account first",
      });
    }

    const accessToken = decryptToken(
      user.githubAccessTokenEncrypted
    );

    // Fetch repository files from GitHub.
    const result = await fetchRepositoryFiles(
      accessToken,
      repository.fullName
    );

    // Refuse incomplete scans before modifying the index.
    if (result.scanComplete !== true) {
      throw new Error(
        "Repository scan is incomplete. Existing indexed data was preserved."
      );
    }

    // Generate embeddings and synchronize PostgreSQL records.
    const indexingResult = await indexRepositoryFiles(
      repository.id,
      result.files,
      {
        scanComplete: result.scanComplete,
      }
    );

    return res.json({
      success: true,
      message: "Repository indexed and synchronized successfully",
      repository: result.repository,
      statistics: {
        totalFilesFound: result.totalFilesFound,
        totalFilesDownloaded: result.totalFilesDownloaded,
        indexedFiles: indexingResult.indexedFiles,
        indexedChunks: indexingResult.indexedChunks,
        skippedFiles: indexingResult.skippedFiles,
        deletedFiles: indexingResult.deletedFiles,
        scanComplete: indexingResult.scanComplete,
      },
    });
  } catch (error) {
    console.error("Repository indexing error:", error);

    return res.status(error.status || 500).json({
      success: false,
      message: "Repository indexing failed",
      error: error.message,
    });
  }
};


const getRepositoryFiles = async (req, res) => {
  try {
    const { projectId, repositoryId } = req.params;

    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        OR: [
          { ownerId: req.userId },
          { members: { some: { userId: req.userId } } }
        ]
      }
    });

    if (!project) return res.status(403).json({ message: "Project access denied" });

    const repository = await prisma.repository.findFirst({
      where: { id: repositoryId, projectId }
    });

    if (!repository) return res.status(404).json({ message: "Repository not found" });

    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: { githubAccessTokenEncrypted: true }
    });

    if (!user?.githubAccessTokenEncrypted) {
      return res.status(400).json({ message: "Connect GitHub first" });
    }

    const token = decryptToken(user.githubAccessTokenEncrypted);

    const branch = req.query.branch || repository.defaultBranch || "main";
    if (!isValidGitBranchName(branch)) {
      return res.status(400).json({ message: "Invalid branch name" });
    }

    const response = await fetch(
      `https://api.github.com/repos/${repository.fullName}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json"
        }
      }
    );

    if (!response.ok) throw new Error(`GitHub returned ${response.status}`);

    const data = await response.json();

    const files = (data.tree || [])
      .filter(f =>
        f.type === "blob" &&
        f.size <= 1000000 &&
        isSafeRepositoryPath(f.path)
      )
      .slice(0, 500)
      .map(f => ({ path: f.path, size: f.size }));

    res.json({ success: true, files, branch });
  } catch (error) {
    console.error("File listing error:", error.message);
    res.status(500).json({ message: "Could not fetch repository files" });
  }
};

const getRepositoryFile = async (req, res) => {
  try {
    const { projectId, repositoryId } = req.params;
    const filePath = req.query.path;

    if (
      typeof filePath !== "string" ||
      !filePath ||
      filePath.length > 500 ||
      filePath.split("/").includes("..")
    ) {
      return res.status(400).json({ message: "Invalid file path" });
    }

    if (!isSafeRepositoryPath(filePath)) {
      return res.status(403).json({ message: "Access to this repository file is blocked" });
    }

    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        OR: [
          { ownerId: req.userId },
          { members: { some: { userId: req.userId } } }
        ]
      }
    });

    if (!project) return res.status(403).json({ message: "Project access denied" });

    const repository = await prisma.repository.findFirst({
      where: { id: repositoryId, projectId }
    });

    if (!repository) return res.status(404).json({ message: "Repository not found" });

    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: { githubAccessTokenEncrypted: true }
    });

    if (!user?.githubAccessTokenEncrypted) {
      return res.status(400).json({ message: "Connect GitHub first" });
    }

    const token = decryptToken(user.githubAccessTokenEncrypted);
    const encodedPath = filePath.split("/").map(encodeURIComponent).join("/");

    const response = await fetch(
      `https://api.github.com/repos/${repository.fullName}/contents/${encodedPath}?ref=${encodeURIComponent((req.query.branch || repository.defaultBranch || "main"))}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json"
        }
      }
    );

    if (!response.ok) throw new Error(`GitHub returned ${response.status}`);

    const data = await response.json();

    if (data.encoding !== "base64" || !data.content) {
      return res.status(400).json({ message: "Unsupported file format" });
    }

    const decodedContent = Buffer.from(data.content, "base64").toString("utf8");

    if (containsLikelySecret(decodedContent)) {
      return res.status(403).json({ message: "File blocked because it appears to contain sensitive credentials" });
    }

    res.json({
      success: true,
      path: filePath,
      content: decodedContent
    });
  } catch (error) {
    console.error("File content error:", error.message);
    res.status(500).json({ message: "Could not fetch file content" });
  }
};


const commitRepositoryFile = async (req, res) => {
  try {
    const { projectId, repositoryId } = req.params;
    const { path: filePath, content, message, branch } = req.body;

    if (
      typeof filePath !== "string" ||
      !filePath ||
      filePath.length > 500 ||
      filePath.split("/").includes("..") ||
      typeof content !== "string" ||
      content.length > 1000000 ||
      typeof message !== "string" ||
      !message.trim() ||
      !isValidGitBranchName(branch) ||
      branch === "main" ||
      branch === "master"
    ) {
      return res.status(400).json({ message: "Invalid file path, content, or commit message" });
    }

    if (!isSafeRepositoryPath(filePath)) {
      return res.status(403).json({ message: "Committing this repository file is blocked" });
    }

    if (containsLikelySecret(content)) {
      return res.status(400).json({ message: "Commit blocked because the content appears to contain sensitive credentials" });
    }

    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        OR: [
          { ownerId: req.userId },
          { members: { some: { userId: req.userId } } }
        ]
      }
    });

    if (!project) return res.status(403).json({ message: "Project access denied" });

    const repository = await prisma.repository.findFirst({
      where: { id: repositoryId, projectId }
    });

    if (!repository) return res.status(404).json({ message: "Repository not found" });

    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: { githubAccessTokenEncrypted: true }
    });

    if (!user?.githubAccessTokenEncrypted) {
      return res.status(400).json({ message: "Connect your GitHub account first" });
    }

    const token = decryptToken(user.githubAccessTokenEncrypted);
    const defaultBranch = repository.defaultBranch || "main";
    if (branch === defaultBranch) {
      return res.status(400).json({
        message: "Direct commits to the default branch are disabled. Select a feature branch."
      });
    }
    const encodedPath = filePath.split("/").map(encodeURIComponent).join("/");
    const endpoint = `https://api.github.com/repos/${repository.fullName}/contents/${encodedPath}`;

    const headers = {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      "X-GitHub-Api-Version": "2022-11-28"
    };

    // Get existing file SHA if the file already exists.
    const existingResponse = await fetch(
      `${endpoint}?ref=${encodeURIComponent(branch)}`,
      { headers }
    );

    let sha;
    if (existingResponse.ok) {
      const existing = await existingResponse.json();
      sha = existing.sha;
    } else if (existingResponse.status !== 404) {
      const error = await existingResponse.json().catch(() => ({}));
      throw new Error(error.message || `GitHub returned ${existingResponse.status}`);
    }

    const payload = {
      message: message.trim(),
      content: Buffer.from(content, "utf8").toString("base64"),
      branch
    };

    if (sha) payload.sha = sha;

    const commitResponse = await fetch(endpoint, {
      method: "PUT",
      headers,
      body: JSON.stringify(payload)
    });

    const result = await commitResponse.json();

    if (!commitResponse.ok) {
      throw new Error(result.message || `GitHub returned ${commitResponse.status}`);
    }

    res.json({
      success: true,
      message: "File committed successfully",
      commit: result.commit?.sha,
      commitUrl: result.commit?.html_url,
      branch,
      path: filePath
    });
  } catch (error) {
    console.error("GitHub commit error:", error.message);
    res.status(500).json({ message: error.message || "Could not commit file to GitHub" });
  }
};



const createRepositoryBranch = async (req, res) => {
  try {
    const { projectId, repositoryId } = req.params;
    const { branch } = req.body;
    if (!isValidGitBranchName(branch)) {
      return res.status(400).json({ message: "Invalid feature branch name" });
    }

    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        OR: [
          { ownerId: req.userId },
          { members: { some: { userId: req.userId } } }
        ]
      }
    });
    if (!project) return res.status(403).json({ message: "Project access denied" });

    const repository = await prisma.repository.findFirst({
      where: { id: repositoryId, projectId }
    });
    if (!repository) return res.status(404).json({ message: "Repository not found" });

    const defaultBranch = repository.defaultBranch || "main";
    if (branch === defaultBranch) {
      return res.status(400).json({ message: "Choose a feature branch name" });
    }

    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: { githubAccessTokenEncrypted: true }
    });
    if (!user?.githubAccessTokenEncrypted) {
      return res.status(400).json({ message: "Connect GitHub first" });
    }

    const token = decryptToken(user.githubAccessTokenEncrypted);
    const headers = {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      "X-GitHub-Api-Version": "2022-11-28"
    };

    const refResponse = await fetch(
      `https://api.github.com/repos/${repository.fullName}/git/ref/heads/${encodeGitRef(defaultBranch)}`,
      { headers }
    );
    const refData = await refResponse.json();
    if (!refResponse.ok) throw new Error(refData.message || "Could not read default branch");

    const createResponse = await fetch(
      `https://api.github.com/repos/${repository.fullName}/git/refs`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          ref: `refs/heads/${branch}`,
          sha: refData.object.sha
        })
      }
    );

    const result = await createResponse.json();
    if (!createResponse.ok) throw new Error(result.message || "Could not create branch");

    res.status(201).json({
      success: true,
      branch,
      sha: result.object?.sha,
      message: "Feature branch created successfully"
    });
  } catch (error) {
    console.error("Branch creation error:", error.message);
    res.status(500).json({ message: error.message || "Could not create feature branch" });
  }
};

const getRepositoryCommits = async (req, res) => {
  try {
    const { projectId, repositoryId } = req.params;

    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        OR: [
          { ownerId: req.userId },
          { members: { some: { userId: req.userId } } }
        ]
      }
    });
    if (!project) return res.status(403).json({ message: "Project access denied" });

    const repository = await prisma.repository.findFirst({
      where: { id: repositoryId, projectId }
    });
    if (!repository) return res.status(404).json({ message: "Repository not found" });

    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: { githubAccessTokenEncrypted: true }
    });
    if (!user?.githubAccessTokenEncrypted) {
      return res.status(400).json({ message: "Connect GitHub first" });
    }

    const token = decryptToken(user.githubAccessTokenEncrypted);
    const branch = req.query.branch || repository.defaultBranch || "main";
    if (!isValidGitBranchName(branch)) {
      return res.status(400).json({ message: "Invalid branch name" });
    }

    const response = await fetch(
      `https://api.github.com/repos/${repository.fullName}/commits?per_page=10&sha=${encodeURIComponent(branch)}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json"
        }
      }
    );

    const data = await response.json();
    if (!response.ok) throw new Error(data.message || "Could not fetch commits");

    res.json({
      success: true,
      commits: data.map(c => ({
        sha: c.sha,
        message: c.commit.message,
        author: c.commit.author?.name,
        date: c.commit.author?.date,
        url: c.html_url
      })),
      branch
    });
  } catch (error) {
    console.error("Commit history error:", error.message);
    res.status(500).json({ message: error.message });
  }
};

const createRepositoryPullRequest = async (req, res) => {
  try {
    const { projectId, repositoryId } = req.params;
    const { title, body = "", head, base } = req.body;

    if (
      typeof title !== "string" || !title.trim() ||
      typeof head !== "string" || !head.trim() ||
      typeof base !== "string" || !base.trim() ||
      !isValidGitBranchName(head.trim()) ||
      !isValidGitBranchName(base.trim()) ||
      head.trim() === base.trim()
    ) {
      return res.status(400).json({
        message: "Provide a title, source branch, and a different target branch"
      });
    }

    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        OR: [
          { ownerId: req.userId },
          { members: { some: { userId: req.userId } } }
        ]
      }
    });
    if (!project) return res.status(403).json({ message: "Project access denied" });

    const repository = await prisma.repository.findFirst({
      where: { id: repositoryId, projectId }
    });
    if (!repository) return res.status(404).json({ message: "Repository not found" });

    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: { githubAccessTokenEncrypted: true }
    });
    if (!user?.githubAccessTokenEncrypted) {
      return res.status(400).json({ message: "Connect GitHub first" });
    }

    const token = decryptToken(user.githubAccessTokenEncrypted);

    const response = await fetch(
      `https://api.github.com/repos/${repository.fullName}/pulls`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json",
          "Content-Type": "application/json",
          "X-GitHub-Api-Version": "2022-11-28"
        },
        body: JSON.stringify({
          title: title.trim(),
          body: typeof body === "string" ? body.slice(0, 5000) : "",
          head: head.trim(),
          base: base.trim()
        })
      }
    );

    const result = await response.json();
    if (!response.ok) throw new Error(result.message || "Could not create pull request");

    res.status(201).json({
      success: true,
      number: result.number,
      title: result.title,
      url: result.html_url,
      state: result.state
    });
  } catch (error) {
    console.error("Pull request error:", error.message);
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  createRepositoryBranch,
  getRepositoryCommits,
  createRepositoryPullRequest,
  commitRepositoryFile,
  getRepositoryFiles,
  getRepositoryFile,
  addRepository,
  getRepositories,
  deleteRepository,
  indexRepository,
};
