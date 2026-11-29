const prisma = require("../config/prisma");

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

    // Validate GitHub URL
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
        message: "URL must be in the format https://github.com/owner/repository",
      });
    }

    const [owner, repositoryName] = parts;

    const fullName = `${owner}/${repositoryName.replace(/\.git$/, "")}`;
    const cleanGithubUrl = `https://github.com/${fullName}`;

    // Check project membership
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

    // Check whether repository is already connected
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

module.exports = {
  addRepository,
  getRepositories,
  deleteRepository,
};
